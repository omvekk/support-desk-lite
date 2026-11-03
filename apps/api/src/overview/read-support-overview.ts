import { subject } from '@casl/ability';
import { type CurrentUser, type SupportOverview, supportOverviewSchema } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, user } from '@repo/db';
import { and, count, desc, eq, isNull, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { defineBusinessAbility } from '../authorization/ability.js';

const overviewCustomer = alias(user, 'support_overview_customer');

export async function readSupportOverview(
  database: DatabaseClient['db'],
  currentUser: CurrentUser,
): Promise<SupportOverview> {
  if (currentUser.role === 'customer') {
    throw new Error('Customer cannot read the Support Overview');
  }

  const roleScope =
    currentUser.role === 'agent' ? eq(ticket.assigneeId, currentUser.id) : undefined;
  const groupedCounts = await database
    .select({ status: ticket.status, total: count() })
    .from(ticket)
    .where(roleScope)
    .groupBy(ticket.status);
  const countsByStatus = {
    open: 0,
    in_progress: 0,
    waiting_customer: 0,
    resolved: 0,
  };
  for (const row of groupedCounts) {
    if (row.status !== 'closed') countsByStatus[row.status] = row.total;
  }

  if (currentUser.role === 'agent') {
    const [recentTickets, highPriorityTickets] = await Promise.all([
      listTicketSummaries(database, currentUser, roleScope),
      listTicketSummaries(database, currentUser, and(roleScope, eq(ticket.priority, 'high'))),
    ]);

    return supportOverviewSchema.parse({
      viewerRole: 'agent',
      counts: countsByStatus,
      recentTickets,
      highPriorityTickets,
    });
  }

  const [unassignedCountRow] = await database
    .select({ total: count() })
    .from(ticket)
    .where(isNull(ticket.assigneeId));
  const unassignedTickets = await listTicketSummaries(
    database,
    currentUser,
    isNull(ticket.assigneeId),
  );

  return supportOverviewSchema.parse({
    viewerRole: 'admin',
    counts: countsByStatus,
    unassignedCount: unassignedCountRow?.total ?? 0,
    unassignedTickets,
  });
}

async function listTicketSummaries(
  database: DatabaseClient['db'],
  currentUser: CurrentUser,
  whereClause: SQL | undefined,
) {
  const rows = await database
    .select({
      id: ticket.id,
      customerId: ticket.customerId,
      assigneeId: ticket.assigneeId,
      number: ticket.number,
      subject: ticket.subject,
      customerName: overviewCustomer.name,
      status: ticket.status,
      priority: ticket.priority,
      updatedAt: ticket.supportUpdatedAt,
    })
    .from(ticket)
    .innerJoin(overviewCustomer, eq(ticket.customerId, overviewCustomer.id))
    .where(whereClause)
    .orderBy(desc(ticket.supportUpdatedAt), desc(ticket.id))
    .limit(5);
  const ability = defineBusinessAbility(currentUser);

  for (const row of rows) {
    if (
      !ability.can(
        'read',
        subject('Ticket', {
          id: row.id,
          customerId: row.customerId,
          assigneeId: row.assigneeId,
          status: row.status,
        }),
      )
    ) {
      throw new Error('The overview SQL scope returned a ticket outside its CASL scope');
    }
  }

  return rows.map((row) => ({
    id: row.id,
    number: `SD-${String(row.number).padStart(4, '0')}`,
    subject: row.subject,
    customerName: row.customerName,
    status: row.status,
    priority: row.priority,
    updatedAt: row.updatedAt.toISOString(),
  }));
}
