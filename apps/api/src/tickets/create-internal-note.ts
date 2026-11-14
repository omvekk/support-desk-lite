import { subject } from '@casl/ability';
import type { CreateInternalNoteRequest, CurrentUser, TicketInternalNote } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketMessage } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';

export type InternalNoteResult =
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'closed' }
  | { status: 'conflict' }
  | { status: 'created'; note: TicketInternalNote };

export async function createInternalNote(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
  request: CreateInternalNoteRequest,
): Promise<InternalNoteResult> {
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
    if (!ability.can('addInternalNote', subject('Ticket', current))) {
      return { status: 'forbidden' };
    }
    if (currentUser.role === 'customer') return { status: 'forbidden' };

    const now = new Date();
    const updateScope = [
      eq(ticket.id, ticketId),
      eq(ticket.status, current.status),
      ...(currentUser.role === 'agent' ? [eq(ticket.assigneeId, currentUser.id)] : []),
    ];
    const [updated] = await transaction
      .update(ticket)
      .set({ supportUpdatedAt: now })
      .where(and(...updateScope))
      .returning({ id: ticket.id });
    if (!updated) return { status: 'conflict' };

    const [message] = await transaction
      .insert(ticketMessage)
      .values({
        ticketId,
        authorId: currentUser.id,
        visibility: 'internal',
        body: request.body,
        createdAt: now,
      })
      .returning({
        id: ticketMessage.id,
        body: ticketMessage.body,
        createdAt: ticketMessage.createdAt,
      });
    if (!message) throw new Error('Internal Note was not created');

    return {
      status: 'created',
      note: {
        ...message,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        visibility: 'internal',
        createdAt: message.createdAt.toISOString(),
      },
    };
  });
}
