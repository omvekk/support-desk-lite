import type { CreateTicketRequest, TicketCreated } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import {
  roundRobinState,
  ticket,
  ticketAnalysis,
  ticketEvent,
  ticketMessage,
  user,
} from '@repo/db';
import { and, asc, eq } from 'drizzle-orm';

export async function createTicket(
  database: DatabaseClient['db'],
  customerId: string,
  request: CreateTicketRequest,
): Promise<TicketCreated & { analysisSubmissionId: string }> {
  return database.transaction(async (transaction) => {
    const now = new Date();
    await transaction
      .insert(roundRobinState)
      .values({ id: 1, lastAgentId: null, updatedAt: now })
      .onConflictDoNothing({ target: roundRobinState.id });

    const [state] = await transaction
      .select({ lastAgentId: roundRobinState.lastAgentId })
      .from(roundRobinState)
      .where(eq(roundRobinState.id, 1))
      .for('update');
    if (!state) throw new Error('Round Robin state row was not available');

    const activeAgents = await transaction
      .select({ id: user.id })
      .from(user)
      .where(and(eq(user.role, 'agent'), eq(user.status, 'active')))
      .orderBy(asc(user.id));
    const lastAgentId = state.lastAgentId;
    const assignee = lastAgentId
      ? (activeAgents.find((agent) => agent.id > lastAgentId) ?? activeAgents[0])
      : activeAgents[0];

    const [createdTicket] = await transaction
      .insert(ticket)
      .values({
        customerId,
        assigneeId: assignee?.id ?? null,
        subject: request.subject,
        status: 'open',
        category: 'other',
        priority: 'medium',
        categoryManuallyConfirmed: false,
        priorityManuallyConfirmed: false,
        createdAt: now,
        customerUpdatedAt: now,
        supportUpdatedAt: now,
      })
      .returning({
        id: ticket.id,
        number: ticket.number,
        subject: ticket.subject,
        status: ticket.status,
        category: ticket.category,
        priority: ticket.priority,
        createdAt: ticket.createdAt,
      });
    if (!createdTicket) throw new Error('Ticket creation did not return a ticket');

    const [analysis] = await transaction
      .insert(ticketAnalysis)
      .values({ ticketId: createdTicket.id, status: 'pending', createdAt: now })
      .returning({ id: ticketAnalysis.id });
    if (!analysis) throw new Error('Ticket analysis submission was not created');

    await transaction.insert(ticketMessage).values({
      ticketId: createdTicket.id,
      authorId: customerId,
      visibility: 'public',
      body: request.description,
      createdAt: now,
    });
    await transaction.insert(ticketEvent).values([
      {
        ticketId: createdTicket.id,
        type: 'created',
        actorUserId: customerId,
        createdAt: now,
      },
      ...(assignee
        ? [
            {
              ticketId: createdTicket.id,
              type: 'assigned' as const,
              actorUserId: null,
              previousValue: null,
              newValue: assignee.id,
              createdAt: new Date(now.getTime() + 1),
            },
          ]
        : []),
    ]);

    if (assignee) {
      await transaction
        .update(roundRobinState)
        .set({ lastAgentId: assignee.id, updatedAt: now })
        .where(eq(roundRobinState.id, 1));
    }

    return {
      id: createdTicket.id,
      number: `SD-${String(createdTicket.number).padStart(4, '0')}`,
      subject: createdTicket.subject,
      status: createdTicket.status,
      category: createdTicket.category,
      priority: createdTicket.priority,
      createdAt: createdTicket.createdAt.toISOString(),
      analysisSubmissionId: analysis.id,
    };
  });
}
