import { subject } from '@casl/ability';
import type { CurrentUser, TicketFieldsUpdate, TicketFieldsUpdateRequest } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, user } from '@repo/db';
import { and, eq, isNull } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';

export type UpdateTicketFieldsResult =
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'closed' }
  | { status: 'conflict' }
  | { status: 'updated'; update: TicketFieldsUpdate };

export async function updateTicketFields(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
  request: TicketFieldsUpdateRequest,
  businessWritesAllowed: boolean,
): Promise<UpdateTicketFieldsResult> {
  return database.transaction(async (transaction) => {
    const [activeUser] = await transaction
      .select({ id: user.id })
      .from(user)
      .where(
        and(eq(user.id, currentUser.id), eq(user.role, currentUser.role), eq(user.banned, false)),
      )
      .for('share')
      .limit(1);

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
    if (!current) {
      return activeUser ? { status: 'not_found' } : { status: 'inactive_user' };
    }

    if (!activeUser) return { status: 'inactive_user' };

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('read', subject('Ticket', current))) return { status: 'not_found' };
    if (!ability.can('updateFields', subject('Ticket', current))) {
      return current.status === 'closed' ? { status: 'closed' } : { status: 'forbidden' };
    }
    if (current.status === 'closed') return { status: 'closed' };
    if (!businessWritesAllowed) return { status: 'read_only' };

    const now = new Date();
    const assigneePredicate =
      current.assigneeId === null
        ? isNull(ticket.assigneeId)
        : eq(ticket.assigneeId, current.assigneeId);
    const [updated] = await transaction
      .update(ticket)
      .set({
        ...(request.category === undefined
          ? {}
          : { category: request.category, categoryManuallyConfirmed: true }),
        ...(request.priority === undefined
          ? {}
          : { priority: request.priority, priorityManuallyConfirmed: true }),
        supportUpdatedAt: now,
      })
      .where(and(eq(ticket.id, ticketId), eq(ticket.status, current.status), assigneePredicate))
      .returning({
        ticketId: ticket.id,
        category: ticket.category,
        priority: ticket.priority,
        categoryManuallyConfirmed: ticket.categoryManuallyConfirmed,
        priorityManuallyConfirmed: ticket.priorityManuallyConfirmed,
        updatedAt: ticket.supportUpdatedAt,
      });
    if (!updated) return { status: 'conflict' };

    return {
      status: 'updated',
      update: {
        ...updated,
        updatedAt: updated.updatedAt.toISOString(),
      },
    };
  });
}
