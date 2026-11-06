import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import { apiErrorResponseSchema, supportOverviewSuccessResponseSchema } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { type ApiEnv, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { readSupportOverview } from './read-support-overview.js';

type SupportOverviewRouterOptions = {
  database?: DatabaseClient['db'];
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns the role-scoped support overview HTTP operation and its contract. */
export function createSupportOverviewRouter(options: SupportOverviewRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { resolveCurrentUser } = options;

  const supportOverviewRoute = createRoute({
    method: 'get',
    path: '/overview',
    operationId: 'getSupportOverview',
    tags: ['Tickets'],
    summary: 'Read the current support user’s role-appropriate overview',
    description:
      'Returns status counts scoped to the current Agent assignment or the Admin’s authorized global scope, with recent and high-priority Agent tickets or the Admin’s unassigned tickets.',
    middleware: requireActiveUser(resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: supportOverviewSuccessResponseSchema } },
        description:
          'An Agent’s assigned counts and ticket summaries, or an Admin’s global counts and unassigned tickets.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Agents and Admins can read the support overview.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const supportOverviewApp = router.openapi(supportOverviewRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('read', 'SupportOverview')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Support overview requires a database connection');

    const overview = await readSupportOverview(options.database, currentUser);
    return successResponse(context, overview, supportOverviewSuccessResponseSchema);
  });

  return supportOverviewApp;
}
