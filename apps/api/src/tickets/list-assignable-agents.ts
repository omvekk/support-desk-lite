import { subject } from '@casl/ability';
import type { CurrentUser, TicketAssignableAgents } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, user } from '@repo/db';
import { and, asc, eq } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';

export type ListAssignableAgentsResult =
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'closed' }
  | { status: 'listed'; result: TicketAssignableAgents };

export async function listAssignableAgents(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
): Promise<ListAssignableAgentsResult> {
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
  if (!resource) return { status: 'not_found' };

  const ability = defineBusinessAbility(currentUser);
  if (!ability.can('read', subject('Ticket', resource))) return { status: 'not_found' };
  if (!ability.can('assign', subject('Ticket', resource))) return { status: 'forbidden' };
  if (resource.status === 'closed') return { status: 'closed' };

  const agents = await database
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(and(eq(user.role, 'agent'), eq(user.status, 'active')))
    .orderBy(asc(user.name), asc(user.id));

  return { status: 'listed', result: { agents } };
}
