import type { AgentAccount, AgentAccountList, AgentAccountListQuery } from '@repo/contracts';
import { agentAccountListSchema } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { user, userAccountStatus } from '@repo/db';
import { and, asc, eq, ilike, or } from 'drizzle-orm';
import { escapeLikePattern } from '../database/escape-like-pattern.js';

export async function listAgentAccounts(
  database: DatabaseClient['db'],
  query: AgentAccountListQuery,
): Promise<AgentAccountList> {
  const search = query.search?.trim();
  const searchFilter = search
    ? or(
        ilike(user.name, `%${escapeLikePattern(search)}%`),
        ilike(user.email, `%${escapeLikePattern(search)}%`),
      )
    : undefined;
  const statusFilter = query.status === 'all' ? undefined : eq(userAccountStatus, query.status);

  const rows = await database
    .select({ id: user.id, name: user.name, email: user.email, status: userAccountStatus })
    .from(user)
    .where(and(eq(user.role, 'agent'), statusFilter, searchFilter))
    .orderBy(asc(user.name), asc(user.id));

  const items: AgentAccount[] = rows.map(({ id, name, email, status }) => ({
    id,
    name,
    email,
    status,
  }));
  return agentAccountListSchema.parse({ items });
}
