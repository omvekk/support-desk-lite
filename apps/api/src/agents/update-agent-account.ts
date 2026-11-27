import {
  type AgentAccount,
  type AgentAccountPasswordResetRequest,
  type AgentAccountUpdateRequest,
  agentAccountSchema,
} from '@repo/contracts';
import type { DatabaseClient, DatabaseTransaction } from '@repo/db';
import { user, userAccountStatus } from '@repo/db';
import { and, eq, ne, sql } from 'drizzle-orm';
import type { AuthInstance } from '../auth/index.js';
import { ApiError } from '../http/responses.js';

function isUniqueConstraintViolation(error: unknown): boolean {
  const visited = new Set<object>();
  let current: unknown = error;
  while (typeof current === 'object' && current !== null && !visited.has(current)) {
    visited.add(current);
    if ('code' in current && current.code === '23505') return true;
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
}

function isBetterAuthEmailConflict(error: unknown): boolean {
  const visited = new Set<object>();
  let current: unknown = error;
  while (typeof current === 'object' && current !== null && !visited.has(current)) {
    visited.add(current);
    if ('body' in current && typeof current.body === 'object' && current.body !== null) {
      const body = current.body;
      if ('code' in body && body.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') return true;
    }
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
}

async function findAgent(transaction: DatabaseTransaction, agentId: string) {
  const [agent] = await transaction
    .select({ id: user.id, name: user.name, email: user.email, status: userAccountStatus })
    .from(user)
    .where(and(eq(user.id, agentId), eq(user.role, 'agent')))
    .for('update')
    .limit(1);
  if (!agent) throw new ApiError(404, 'NOT_FOUND', 'Agent account was not found');
  return agent;
}

async function assertEmailAvailable(
  transaction: DatabaseTransaction,
  agentId: string,
  email: string,
): Promise<void> {
  const [duplicate] = await transaction
    .select({ id: user.id })
    .from(user)
    .where(and(sql`lower(${user.email}) = ${email}`, ne(user.id, agentId)))
    .limit(1);
  if (duplicate) {
    throw new ApiError(409, 'CONFLICT', 'An account already uses this login email');
  }
}

export async function updateAgentAccount(
  database: DatabaseClient['db'],
  auth: AuthInstance,
  headers: Headers,
  agentId: string,
  request: AgentAccountUpdateRequest,
): Promise<AgentAccount> {
  const email = request.email?.trim().toLowerCase();

  try {
    return await database.transaction(async (transaction) => {
      const current = await findAgent(transaction, agentId);
      const emailChanged = email !== undefined && email !== current.email;
      if (emailChanged && email) await assertEmailAvailable(transaction, agentId, email);

      const data = {
        ...(request.name !== undefined ? { name: request.name.trim() } : {}),
        ...(email !== undefined ? { email } : {}),
      };
      const transactionAuth = auth.forDatabaseTransaction(transaction);
      const updated = await transactionAuth.api.adminUpdateUser({
        headers,
        body: { userId: agentId, data },
      });

      if (emailChanged) {
        await transactionAuth.api.revokeUserSessions({ headers, body: { userId: agentId } });
      }

      return agentAccountSchema.parse({
        id: updated.id,
        name: updated.name,
        email: updated.email,
        status: updated.banned ? 'disabled' : 'active',
      });
    });
  } catch (error) {
    if ((isUniqueConstraintViolation(error) || isBetterAuthEmailConflict(error)) && email) {
      const [duplicate] = await database
        .select({ id: user.id })
        .from(user)
        .where(and(sql`lower(${user.email}) = ${email}`, ne(user.id, agentId)))
        .limit(1);
      if (duplicate) {
        throw new ApiError(409, 'CONFLICT', 'An account already uses this login email');
      }
    }
    throw error;
  }
}

export async function resetAgentAccountPassword(
  database: DatabaseClient['db'],
  auth: AuthInstance,
  headers: Headers,
  agentId: string,
  request: AgentAccountPasswordResetRequest,
): Promise<AgentAccount> {
  return database.transaction(async (transaction) => {
    const agent = await findAgent(transaction, agentId);
    const transactionAuth = auth.forDatabaseTransaction(transaction);

    await transactionAuth.api.setUserPassword({
      headers,
      body: { userId: agentId, newPassword: request.password },
    });
    await transactionAuth.api.revokeUserSessions({ headers, body: { userId: agentId } });

    return agentAccountSchema.parse(agent);
  });
}
