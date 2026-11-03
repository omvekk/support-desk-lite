import { subject } from '@casl/ability';
import type { CurrentUser, TicketStateChange } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketEvent } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';

export type TicketStateChangeResult =
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'closed' }
  | { status: 'conflict' }
  | { status: 'changed'; change: TicketStateChange };

export async function startOrReopenTicket(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
): Promise<TicketStateChangeResult> {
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
    if (!ability.can('changeStatus', subject('Ticket', current))) {
      return { status: 'forbidden' };
    }
    if (
      current.status !== 'open' &&
      current.status !== 'waiting_customer' &&
      current.status !== 'resolved'
    ) {
      return { status: 'conflict' };
    }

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
        status: 'in_progress',
        customerUpdatedAt: now,
        supportUpdatedAt: now,
      })
      .where(and(...updateScope))
      .returning({ id: ticket.id });
    if (!updated) return { status: 'conflict' };

    await transaction.insert(ticketEvent).values({
      ticketId,
      type: 'status_changed',
      actorUserId: currentUser.id,
      previousValue: current.status,
      newValue: 'in_progress',
      createdAt: now,
    });

    return {
      status: 'changed',
      change: {
        id: ticketId,
        previousStatus: current.status,
        status: 'in_progress',
        updatedAt: now.toISOString(),
      },
    };
  });
}

export async function closeResolvedTicket(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
): Promise<TicketStateChangeResult> {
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
    if (current.status !== 'resolved') return { status: 'conflict' };

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('close', subject('Ticket', current))) {
      return { status: 'forbidden' };
    }

    const now = new Date();
    const updateScope = [
      eq(ticket.id, ticketId),
      eq(ticket.customerId, currentUser.id),
      eq(ticket.status, 'resolved'),
    ];
    const [updated] = await transaction
      .update(ticket)
      .set({ status: 'closed', customerUpdatedAt: now, supportUpdatedAt: now })
      .where(and(...updateScope))
      .returning({ id: ticket.id });
    if (!updated) return { status: 'conflict' };

    await transaction.insert(ticketEvent).values({
      ticketId,
      type: 'status_changed',
      actorUserId: currentUser.id,
      previousValue: 'resolved',
      newValue: 'closed',
      createdAt: now,
    });

    return {
      status: 'changed',
      change: {
        id: ticketId,
        previousStatus: 'resolved',
        status: 'closed',
        updatedAt: now.toISOString(),
      },
    };
  });
}
