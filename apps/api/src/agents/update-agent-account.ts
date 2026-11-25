import {
  type AgentAccount,
  type AgentAccountPasswordResetRequest,
  type AgentAccountUpdateRequest,
  agentAccountSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { account, session, user } from '@repo/db';
import { and, eq, ne, sql } from 'drizzle-orm';
import type { AuthInstance } from '../auth/index.js';
import { ApiError } from '../http/responses.js';

type UpdatedAgentAccount = {
  agent: AgentAccount;
  emailChanged: boolean;
};

function isUniqueConstraintViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}

export async function updateAgentAccount(
  database: DatabaseClient['db'],
  agentId: string,
  request: AgentAccountUpdateRequest,
): Promise<UpdatedAgentAccount> {
  const email = request.email?.trim().toLowerCase();

  try {
    return await database.transaction(async (transaction) => {
      const [current] = await transaction
        .select({ id: user.id, name: user.name, email: user.email, status: user.status })
        .from(user)
        .where(and(eq(user.id, agentId), eq(user.role, 'agent')))
        .for('update')
        .limit(1);
      if (!current) throw new ApiError(404, 'NOT_FOUND', 'Agent account was not found');

      const emailChanged = email !== undefined && email !== current.email;
      if (emailChanged && email) {
        const [duplicate] = await transaction
          .select({ id: user.id })
          .from(user)
          .where(and(sql`lower(${user.email}) = ${email}`, ne(user.id, agentId)))
          .limit(1);
        if (duplicate) {
          throw new ApiError(409, 'CONFLICT', 'An account already uses this login email');
        }
      }

      const [updated] = await transaction
        .update(user)
        .set({
          ...(request.name !== undefined ? { name: request.name.trim() } : {}),
          ...(email !== undefined ? { email } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(user.id, agentId), eq(user.role, 'agent')))
        .returning({ id: user.id, name: user.name, email: user.email, status: user.status });
      if (!updated) throw new ApiError(404, 'NOT_FOUND', 'Agent account was not found');
      if (emailChanged) {
        await transaction.delete(session).where(eq(session.userId, agentId));
      }

      return {
        agent: agentAccountSchema.parse(updated),
        emailChanged,
      };
    });
  } catch (error) {
    if (isUniqueConstraintViolation(error) && email) {
      throw new ApiError(409, 'CONFLICT', 'An account already uses this login email');
    }
    throw error;
  }
}

export async function resetAgentAccountPassword(
  database: DatabaseClient['db'],
  auth: AuthInstance,
  agentId: string,
  request: AgentAccountPasswordResetRequest,
): Promise<AgentAccount> {
  const authContext = await auth.$context;
  const passwordHash = await authContext.password.hash(request.password);

  return database.transaction(async (transaction) => {
    const [target] = await transaction
      .select({ id: user.id, name: user.name, email: user.email, status: user.status })
      .from(user)
      .where(and(eq(user.id, agentId), eq(user.role, 'agent')))
      .for('update')
      .limit(1);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Agent account was not found');

    const [credential] = await transaction
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, agentId), eq(account.providerId, 'credential')))
      .for('update')
      .limit(1);
    if (!credential) throw new ApiError(404, 'NOT_FOUND', 'Agent credentials were not found');

    await transaction
      .update(account)
      .set({ password: passwordHash, updatedAt: new Date() })
      .where(eq(account.id, credential.id));
    await transaction.delete(session).where(eq(session.userId, agentId));

    return agentAccountSchema.parse(target);
  });
}
