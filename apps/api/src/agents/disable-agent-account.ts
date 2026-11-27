import type { AgentAccountDisable } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { roundRobinState, ticket, ticketEvent, user } from '@repo/db';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { AuthInstance } from '../auth/index.js';
import { ApiError } from '../http/responses.js';

const releasableTicketStatuses = ['open', 'in_progress', 'waiting_customer', 'resolved'] as const;

export async function disableAgentAccount(
  database: DatabaseClient['db'],
  auth: AuthInstance,
  headers: Headers,
  actorUserId: string,
  agentId: string,
): Promise<AgentAccountDisable> {
  return database.transaction(async (transaction) => {
    await transaction
      .insert(roundRobinState)
      .values({ id: 1, lastAgentId: null, updatedAt: new Date() })
      .onConflictDoNothing({ target: roundRobinState.id });

    const [roundRobinLock] = await transaction
      .select({ id: roundRobinState.id })
      .from(roundRobinState)
      .where(eq(roundRobinState.id, 1))
      .for('update')
      .limit(1);
    if (!roundRobinLock) throw new Error('Round Robin state row was not available');

    const [agent] = await transaction
      .select({ id: user.id, banned: user.banned })
      .from(user)
      .where(and(eq(user.id, agentId), eq(user.role, 'agent')))
      .for('no key update')
      .limit(1);
    if (!agent) throw new ApiError(404, 'NOT_FOUND', 'Agent account was not found');
    if (agent.banned) {
      return { id: agent.id, status: 'disabled', releasedTicketCount: 0 };
    }

    await transaction
      .select({ id: ticket.id })
      .from(ticket)
      .where(
        and(eq(ticket.assigneeId, agentId), inArray(ticket.status, [...releasableTicketStatuses])),
      )
      .orderBy(asc(ticket.id))
      .for('update');

    const transactionAuth = auth.forDatabaseTransaction(transaction);
    await transactionAuth.api.banUser({
      headers,
      body: { userId: agentId, banReason: 'Agent disabled through Support Desk' },
    });

    const now = new Date();
    const releasedTickets = await transaction
      .update(ticket)
      .set({ assigneeId: null, supportUpdatedAt: now })
      .where(
        and(eq(ticket.assigneeId, agentId), inArray(ticket.status, [...releasableTicketStatuses])),
      )
      .returning({ id: ticket.id });

    if (releasedTickets.length > 0) {
      await transaction.insert(ticketEvent).values(
        releasedTickets.map(({ id }) => ({
          ticketId: id,
          type: 'agent_disabled' as const,
          actorUserId,
          previousValue: agentId,
          newValue: null,
          createdAt: now,
        })),
      );
    }

    return {
      id: agent.id,
      status: 'disabled',
      releasedTicketCount: releasedTickets.length,
    };
  });
}
