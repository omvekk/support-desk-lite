import type { AgentAccount, AgentAccountCreateRequest } from '@repo/contracts';
import { agentAccountSchema } from '@repo/contracts';
import type { DatabaseClient, DatabaseTransaction } from '@repo/db';
import { user } from '@repo/db';
import { sql } from 'drizzle-orm';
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

async function createInTransaction(
  transaction: DatabaseTransaction,
  auth: AuthInstance,
  headers: Headers,
  request: AgentAccountCreateRequest,
  email: string,
): Promise<AgentAccount> {
  const [existingUser] = await transaction
    .select({ id: user.id })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`)
    .limit(1);
  if (existingUser) {
    throw new ApiError(409, 'CONFLICT', 'An account already uses this login email');
  }

  const created = await auth.forDatabaseTransaction(transaction).api.createUser({
    headers,
    body: {
      name: request.name.trim(),
      email,
      password: request.password,
      role: 'agent',
    },
  });

  return agentAccountSchema.parse({
    id: created.user.id,
    name: created.user.name,
    email: created.user.email,
    status: created.user.banned ? 'disabled' : 'active',
  });
}

export async function createAgentAccount(
  database: DatabaseClient['db'],
  auth: AuthInstance,
  headers: Headers,
  request: AgentAccountCreateRequest,
): Promise<AgentAccount> {
  const email = request.email.trim().toLowerCase();
  try {
    return await database.transaction((transaction) =>
      createInTransaction(transaction, auth, headers, request, email),
    );
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      const [racingUser] = await database
        .select({ id: user.id })
        .from(user)
        .where(sql`lower(${user.email}) = ${email}`)
        .limit(1);
      if (racingUser) {
        throw new ApiError(409, 'CONFLICT', 'An account already uses this login email');
      }
    }
    throw error;
  }
}
