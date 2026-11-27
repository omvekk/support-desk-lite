import { type AgentAccountEnable, agentAccountEnableSchema } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { user } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import type { AuthInstance } from '../auth/index.js';
import { ApiError } from '../http/responses.js';

export async function enableAgentAccount(
  database: DatabaseClient['db'],
  auth: AuthInstance,
  headers: Headers,
  agentId: string,
): Promise<AgentAccountEnable> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select({ id: user.id, banned: user.banned })
      .from(user)
      .where(and(eq(user.id, agentId), eq(user.role, 'agent')))
      .for('update')
      .limit(1);
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Agent account was not found');

    if (existing.banned) {
      const transactionAuth = auth.forDatabaseTransaction(transaction);
      await transactionAuth.api.revokeUserSessions({ headers, body: { userId: agentId } });
      const unbanned = await transactionAuth.api.unbanUser({ headers, body: { userId: agentId } });
      return agentAccountEnableSchema.parse({ id: unbanned.user.id, status: 'active' });
    }

    return agentAccountEnableSchema.parse({ id: existing.id, status: 'active' });
  });
}
