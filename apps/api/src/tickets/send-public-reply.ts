import { subject } from '@casl/ability';
import type {
  CurrentUser,
  PublicReplyOperationRequest,
  TicketPublicReply,
  TicketStatus,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketEvent, ticketMessage } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';

export type PublicReplyResult =
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'closed' }
  | { status: 'conflict' }
  | { status: 'created'; reply: TicketPublicReply };

export async function sendPublicReply(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
  request: PublicReplyOperationRequest,
): Promise<PublicReplyResult> {
  return database.transaction(async (transaction) => {
    const scope = [eq(ticket.id, ticketId)];
    if (currentUser.role === 'customer') scope.push(eq(ticket.customerId, currentUser.id));
    if (currentUser.role === 'agent') scope.push(eq(ticket.assigneeId, currentUser.id));

    const [current] = await transaction
      .select({
        id: ticket.id,
        customerId: ticket.customerId,
        assigneeId: ticket.assigneeId,
        status: ticket.status,
      })
      .from(ticket)
      .where(and(...scope))
      .for('update')
      .limit(1);
    if (!current) return { status: 'not_found' };

    if (current.status === 'closed') return { status: 'closed' };

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('reply', subject('Ticket', current))) {
      return { status: 'forbidden' };
    }

    const intent = 'intent' in request ? request.intent : undefined;
    if (intent && currentUser.role === 'customer') return { status: 'forbidden' };
    if (intent && !ability.can('changeStatus', subject('Ticket', current))) {
      return { status: 'forbidden' };
    }

    if (intent) {
      const allowedIntent =
        current.status === 'open' ||
        current.status === 'in_progress' ||
        (current.status === 'waiting_customer' && intent === 'resolved');
      if (!allowedIntent) return { status: 'conflict' };
    }

    const nextStatus: TicketStatus = intent
      ? intent
      : currentUser.role === 'customer' &&
          (current.status === 'waiting_customer' || current.status === 'resolved')
        ? 'in_progress'
        : current.status;
    const now = new Date();
    const updateScope = [
      eq(ticket.id, ticketId),
      eq(ticket.status, current.status),
      ...(currentUser.role === 'customer' ? [eq(ticket.customerId, currentUser.id)] : []),
      ...(currentUser.role === 'agent' ? [eq(ticket.assigneeId, currentUser.id)] : []),
    ];
    const [updated] = await transaction
      .update(ticket)
      .set({
        status: nextStatus,
        customerUpdatedAt: now,
        supportUpdatedAt: now,
      })
      .where(and(...updateScope))
      .returning({ status: ticket.status });
    if (!updated) return { status: 'conflict' };

    const [message] = await transaction
      .insert(ticketMessage)
      .values({
        ticketId,
        authorId: currentUser.id,
        visibility: 'public',
        body: request.body,
        createdAt: now,
      })
      .returning({
        id: ticketMessage.id,
        body: ticketMessage.body,
        createdAt: ticketMessage.createdAt,
      });
    if (!message) throw new Error('Public reply was not created');

    if (nextStatus !== current.status) {
      await transaction.insert(ticketEvent).values({
        ticketId,
        type: 'status_changed',
        actorUserId: currentUser.id,
        previousValue: current.status,
        newValue: nextStatus,
        createdAt: now,
      });
    }

    return {
      status: 'created',
      reply: {
        ...message,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        status: updated.status,
        updatedAt: now.toISOString(),
        createdAt: message.createdAt.toISOString(),
      },
    };
  });
}
