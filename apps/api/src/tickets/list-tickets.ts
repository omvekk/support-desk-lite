import { subject } from '@casl/ability';
import {
  type CurrentUser,
  type TicketList,
  type TicketListQuery,
  ticketListSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, user } from '@repo/db';
import { and, asc, count, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { defineBusinessAbility } from '../authorization/ability.js';

const listAssignee = alias(user, 'ticket_list_assignee');
const listCustomer = alias(user, 'ticket_list_customer');

export async function listTickets(
  database: DatabaseClient['db'],
  currentUser: CurrentUser,
  query: TicketListQuery,
): Promise<TicketList> {
  const roleScope =
    currentUser.role === 'customer'
      ? eq(ticket.customerId, currentUser.id)
      : currentUser.role === 'agent'
        ? eq(ticket.assigneeId, currentUser.id)
        : undefined;
  const search = query.search ? ticketSearchFilter(query.search) : undefined;
  const assignee =
    currentUser.role === 'admin' && query.assigneeId
      ? query.assigneeId === 'unassigned'
        ? isNull(ticket.assigneeId)
        : eq(ticket.assigneeId, query.assigneeId)
      : undefined;
  const filterScope = and(
    roleScope,
    query.category ? eq(ticket.category, query.category) : undefined,
    query.priority ? eq(ticket.priority, query.priority) : undefined,
    assignee,
    search,
  );

  const statusRows = await database
    .select({ status: ticket.status, total: count() })
    .from(ticket)
    .where(filterScope)
    .groupBy(ticket.status);

  const byStatus = {
    open: 0,
    in_progress: 0,
    waiting_customer: 0,
    resolved: 0,
    closed: 0,
  };
  for (const row of statusRows) byStatus[row.status] = row.total;
  const all = Object.values(byStatus).reduce((sum, total) => sum + total, 0);
  const totalItems = query.status ? byStatus[query.status] : all;
  const totalPages = Math.ceil(totalItems / query.pageSize);
  const pageWhere = and(filterScope, query.status ? eq(ticket.status, query.status) : undefined);
  const offset = (query.page - 1) * query.pageSize;
  const counts = { all, byStatus };
  const pagination = { page: query.page, pageSize: query.pageSize, totalItems, totalPages };

  if (currentUser.role === 'customer') {
    const items = await database
      .select({
        id: ticket.id,
        customerId: ticket.customerId,
        assigneeId: ticket.assigneeId,
        number: ticket.number,
        subject: ticket.subject,
        status: ticket.status,
        createdAt: ticket.createdAt,
        updatedAt: ticket.customerUpdatedAt,
        assigneeName: listAssignee.name,
      })
      .from(ticket)
      .leftJoin(listAssignee, eq(ticket.assigneeId, listAssignee.id))
      .where(pageWhere)
      .orderBy(desc(ticket.customerUpdatedAt), desc(ticket.id))
      .limit(query.pageSize)
      .offset(offset);
    assertAuthorizedRows(currentUser, items);

    return ticketListSchema.parse({
      viewerRole: 'customer',
      items: items.map((item) => ({
        id: item.id,
        number: `SD-${String(item.number).padStart(4, '0')}`,
        subject: item.subject,
        status: item.status,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
        assigneeName: item.assigneeName,
      })),
      counts,
      pagination,
    });
  }

  const items = await database
    .select({
      id: ticket.id,
      customerId: ticket.customerId,
      number: ticket.number,
      subject: ticket.subject,
      status: ticket.status,
      category: ticket.category,
      priority: ticket.priority,
      createdAt: ticket.createdAt,
      updatedAt: ticket.supportUpdatedAt,
      assigneeId: ticket.assigneeId,
      assigneeName: listAssignee.name,
      customerName: listCustomer.name,
    })
    .from(ticket)
    .innerJoin(listCustomer, eq(ticket.customerId, listCustomer.id))
    .leftJoin(listAssignee, eq(ticket.assigneeId, listAssignee.id))
    .where(pageWhere)
    .orderBy(desc(ticket.supportUpdatedAt), desc(ticket.id))
    .limit(query.pageSize)
    .offset(offset);
  assertAuthorizedRows(currentUser, items);

  const staffItems = items.map((item) => ({
    id: item.id,
    number: `SD-${String(item.number).padStart(4, '0')}`,
    subject: item.subject,
    status: item.status,
    category: item.category,
    priority: item.priority,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    assigneeId: item.assigneeId,
    assigneeName: item.assigneeName,
    customerName: item.customerName,
  }));

  if (currentUser.role === 'admin') {
    const assigneeOptions = await database
      .selectDistinct({ id: user.id, name: user.name })
      .from(user)
      .where(eq(user.role, 'agent'))
      .orderBy(asc(user.name), asc(user.id));

    return ticketListSchema.parse({
      viewerRole: 'admin',
      items: staffItems,
      assigneeOptions,
      counts,
      pagination,
    });
  }

  return ticketListSchema.parse({
    viewerRole: 'agent',
    items: staffItems,
    counts,
    pagination,
  });
}

function ticketSearchFilter(search: string) {
  const subjectPattern = `%${escapeLikePattern(search)}%`;
  const numberSearch = search.replace(/^sd-/i, '').replace(/^0+(?=\d)/, '');
  const numberPattern = /^\d+$/.test(numberSearch)
    ? `%${escapeLikePattern(numberSearch)}%`
    : undefined;
  const numberMatch = numberPattern
    ? sql`lpad(${ticket.number}::text, 4, '0') ILIKE ${numberPattern}`
    : undefined;

  return or(ilike(ticket.subject, subjectPattern), numberMatch);
}

function escapeLikePattern(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');
}

function assertAuthorizedRows(
  currentUser: CurrentUser,
  rows: Array<{
    id: string;
    customerId: string;
    assigneeId: string | null;
    status: string;
  }>,
) {
  const ability = defineBusinessAbility(currentUser);
  for (const row of rows) {
    if (!ability.can('read', subject('Ticket', row))) {
      throw new Error('The ticket list SQL scope returned a ticket outside its CASL scope');
    }
  }
}
