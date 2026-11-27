import { subject } from '@casl/ability';
import { type CurrentUser, currentUserSchema } from '@repo/contracts';
import { type DatabaseClient, user, userAccountStatus } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import type { MiddlewareHandler } from 'hono';
import { defineBusinessAbility } from '../authorization/ability.js';
import { type ApiEnv, errorResponse } from '../http/responses.js';
import type { createAuth } from './index.js';

export type CurrentUserResolver = (request: Request) => Promise<CurrentUser | null>;

type AuthInstance = ReturnType<typeof createAuth>;

export function createCurrentUserResolver(
  auth: AuthInstance,
  database: DatabaseClient['db'],
): CurrentUserResolver {
  return async (request) => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return null;

    const [record] = await database
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: userAccountStatus,
      })
      .from(user)
      .where(and(eq(user.id, session.user.id), eq(user.banned, false)))
      .limit(1);

    if (!record) return null;
    const parsed = currentUserSchema.safeParse(record);
    if (!parsed.success) return null;

    const ability = defineBusinessAbility(parsed.data);
    return ability.can('read', subject('CurrentUser', { id: parsed.data.id })) ? parsed.data : null;
  };
}

export function requireActiveUser(
  resolveCurrentUser: CurrentUserResolver,
): MiddlewareHandler<ApiEnv> {
  return async (context, next) => {
    const currentUser = await resolveCurrentUser(context.req.raw);
    if (currentUser?.status !== 'active') {
      return errorResponse(context, 401, 'UNAUTHORIZED', 'Authentication is required');
    }

    context.set('currentUser', currentUser);
    await next();
  };
}
