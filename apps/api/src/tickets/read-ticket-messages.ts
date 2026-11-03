import { subject } from '@casl/ability';
import {
  type CurrentUser,
  type TicketMessages,
  type TicketMessagesQuery,
  ticketMessagesSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketMessage, user } from '@repo/db';
import { and, desc, eq, lt, or } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';

export async function readTicketMessages(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
  query: TicketMessagesQuery,
): Promise<TicketMessages | null> {
  const scope = [eq(ticket.id, ticketId)];
  if (currentUser.role === 'customer') scope.push(eq(ticket.customerId, currentUser.id));
  if (currentUser.role === 'agent') scope.push(eq(ticket.assigneeId, currentUser.id));

  const [resource] = await database
    .select({
      id: ticket.id,
      customerId: ticket.customerId,
      assigneeId: ticket.assigneeId,
      status: ticket.status,
    })
    .from(ticket)
    .where(and(...scope))
    .limit(1);
  if (!resource) return null;

  const ability = defineBusinessAbility(currentUser);
  if (!ability.can('read', subject('Ticket', resource))) return null;

  const cursorPredicate =
    query.beforeCreatedAt && query.beforeId
      ? or(
          lt(ticketMessage.createdAt, new Date(query.beforeCreatedAt)),
          and(
            eq(ticketMessage.createdAt, new Date(query.beforeCreatedAt)),
            lt(ticketMessage.id, query.beforeId),
          ),
        )
      : undefined;
  const visibilityPredicate =
    currentUser.role === 'customer' ? eq(ticketMessage.visibility, 'public') : undefined;
  const rows = await database
    .select({
      id: ticketMessage.id,
      authorName: user.name,
      authorRole: user.role,
      body: ticketMessage.body,
      visibility: ticketMessage.visibility,
      createdAt: ticketMessage.createdAt,
    })
    .from(ticketMessage)
    .innerJoin(user, eq(ticketMessage.authorId, user.id))
    .where(and(eq(ticketMessage.ticketId, ticketId), visibilityPredicate, cursorPredicate))
    .orderBy(desc(ticketMessage.createdAt), desc(ticketMessage.id))
    .limit(query.limit + 1);
  const hasOlder = rows.length > query.limit;
  const pageRows = rows.slice(0, query.limit);
  const oldest = pageRows.at(-1);
  const page = pageRows.reverse();
  const cursor =
    hasOlder && oldest ? { createdAt: oldest.createdAt.toISOString(), id: oldest.id } : null;

  return currentUser.role === 'customer'
    ? ticketMessagesSchema.parse({
        viewerRole: 'customer',
        messages: page.map(({ visibility: _visibility, ...message }) => ({
          ...message,
          createdAt: message.createdAt.toISOString(),
        })),
        page: { hasOlder, nextCursor: cursor },
      })
    : ticketMessagesSchema.parse({
        viewerRole: currentUser.role,
        messages: page.map((message) => ({
          ...message,
          createdAt: message.createdAt.toISOString(),
        })),
        page: { hasOlder, nextCursor: cursor },
      });
}
