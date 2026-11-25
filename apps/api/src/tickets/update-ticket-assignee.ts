import { subject } from '@casl/ability';
import type {
  CurrentUser,
  TicketAssigneeUpdate,
  TicketAssigneeUpdateRequest,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketEvent, user } from '@repo/db';
import { and, eq, isNull } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';

export type UpdateTicketAssigneeResult =
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'read_only' }
  | { status: 'closed' }
  | { status: 'invalid_assignee' }
  | { status: 'conflict' }
  | { status: 'updated'; update: TicketAssigneeUpdate };

export async function updateTicketAssignee(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
  request: TicketAssigneeUpdateRequest,
  businessWritesAllowed: boolean,
): Promise<UpdateTicketAssigneeResult> {
  return database.transaction(async (transaction) => {
    let assigneeName: string | null = null;
    let assigneeIsActive = true;
    if (request.assigneeId !== null) {
      const [candidate] = await transaction
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(and(eq(user.id, request.assigneeId), eq(user.role, 'agent'), eq(user.banned, false)))
        .for('share')
        .limit(1);
      assigneeIsActive = candidate !== undefined;
      assigneeName = candidate?.name ?? null;
    }

    const scope = [eq(ticket.id, ticketId)];
    if (currentUser.role === 'customer') scope.push(eq(ticket.customerId, currentUser.id));
    if (currentUser.role === 'agent') scope.push(eq(ticket.assigneeId, currentUser.id));

    const [current] = await transaction
      .select({
        id: ticket.id,
        customerId: ticket.customerId,
        assigneeId: ticket.assigneeId,
        status: ticket.status,
        supportUpdatedAt: ticket.supportUpdatedAt,
      })
      .from(ticket)
      .where(and(...scope))
      .for('update')
      .limit(1);
    if (!current) return { status: 'not_found' };

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('read', subject('Ticket', current))) return { status: 'not_found' };
    if (!ability.can('assign', subject('Ticket', current))) return { status: 'forbidden' };
    if (current.status === 'closed') return { status: 'closed' };
    if (!businessWritesAllowed) return { status: 'read_only' };
    if (!assigneeIsActive) return { status: 'invalid_assignee' };

    if (current.assigneeId === request.assigneeId) {
      return {
        status: 'updated',
        update: {
          ticketId,
          assigneeId: current.assigneeId,
          assigneeName,
          updatedAt: current.supportUpdatedAt.toISOString(),
        },
      };
    }

    const now = new Date();
    const assigneePredicate =
      current.assigneeId === null
        ? isNull(ticket.assigneeId)
        : eq(ticket.assigneeId, current.assigneeId);
    const [updated] = await transaction
      .update(ticket)
      .set({ assigneeId: request.assigneeId, supportUpdatedAt: now })
      .where(and(eq(ticket.id, ticketId), eq(ticket.status, current.status), assigneePredicate))
      .returning({ id: ticket.id });
    if (!updated) return { status: 'conflict' };

    await transaction.insert(ticketEvent).values({
      ticketId,
      type: 'assigned',
      actorUserId: currentUser.id,
      previousValue: current.assigneeId,
      newValue: request.assigneeId,
      createdAt: now,
    });

    return {
      status: 'updated',
      update: {
        ticketId,
        assigneeId: request.assigneeId,
        assigneeName,
        updatedAt: now.toISOString(),
      },
    };
  });
}
