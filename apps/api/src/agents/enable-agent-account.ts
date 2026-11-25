import { type AgentAccountEnable, agentAccountEnableSchema } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { user } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { ApiError } from '../http/responses.js';

export async function enableAgentAccount(
  database: DatabaseClient['db'],
  agentId: string,
): Promise<AgentAccountEnable> {
  const [enabled] = await database
    .update(user)
    .set({ status: 'active', updatedAt: new Date() })
    .where(and(eq(user.id, agentId), eq(user.role, 'agent'), eq(user.status, 'disabled')))
    .returning({ id: user.id });

  if (enabled) return agentAccountEnableSchema.parse({ id: enabled.id, status: 'active' });

  const [existing] = await database
    .select({ id: user.id, status: user.status })
    .from(user)
    .where(and(eq(user.id, agentId), eq(user.role, 'agent')))
    .limit(1);
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Agent account was not found');

  return agentAccountEnableSchema.parse({ id: existing.id, status: existing.status });
}
