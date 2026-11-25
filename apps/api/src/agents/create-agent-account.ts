import type { AgentAccount, AgentAccountCreateRequest } from '@repo/contracts';
import { agentAccountSchema } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { user } from '@repo/db';
import { sql } from 'drizzle-orm';
import type { AuthInstance } from '../auth/index.js';
import { ApiError } from '../http/responses.js';

export async function createAgentAccount(
  database: DatabaseClient['db'],
  auth: AuthInstance,
  request: AgentAccountCreateRequest,
): Promise<AgentAccount> {
  const email = request.email.trim().toLowerCase();
  const authContext = await auth.$context;
  const [existingUser] = await database
    .select({ id: user.id })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`)
    .limit(1);
  if (existingUser) {
    throw new ApiError(409, 'CONFLICT', 'An account already uses this login email');
  }

  const id = authContext.generateId({ model: 'user' });
  if (!id) throw new Error('Better Auth did not generate an Agent account ID');

  const userData = {
    id,
    name: request.name.trim(),
    email,
    emailVerified: false,
    role: 'agent',
    status: 'active',
  };
  const password = await authContext.password.hash(request.password);

  try {
    const created = await authContext.internalAdapter.createOAuthUser(userData, {
      accountId: id,
      providerId: 'credential',
      password,
    });

    return agentAccountSchema.parse({
      id: created.user.id,
      name: created.user.name,
      email: created.user.email,
      status: 'active',
    });
  } catch (error) {
    // The database unique constraint is authoritative when two requests race.
    // Better Auth's transactional createOAuthUser rolls back both rows; look up
    // the winner only after that transaction has settled.
    const [racingUser] = await database
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.email}) = ${email}`)
      .limit(1);
    if (racingUser) {
      throw new ApiError(409, 'CONFLICT', 'An account already uses this login email');
    }
    throw error;
  }
}
