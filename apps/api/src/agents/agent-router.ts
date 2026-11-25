import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  agentAccountListQuerySchema,
  agentAccountListSuccessResponseSchema,
  apiErrorResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { type ApiEnv, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { listAgentAccounts } from './list-agent-accounts.js';

type AgentRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns the Admin-only Agent account list contract and handler. */
export function createAgentRouter(options: AgentRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });

  const listRoute = createRoute({
    method: 'get',
    path: '/agents',
    operationId: 'listAgentAccounts',
    tags: ['Agent Management'],
    summary: 'List Agent accounts',
    description:
      'Full-business Admins can search Agent names and login emails and filter by account status. The response contains no credential data or account totals.',
    request: {
      query: agentAccountListQuerySchema,
    },
    middleware: requireActiveUser(options.resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: agentAccountListSuccessResponseSchema } },
        description: 'Agent accounts matching the requested search and status filters.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The search or status filter is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins in full-business mode can read Agent accounts.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  return router.openapi(listRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('read', 'AgentAccount')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.businessWritesAllowed) {
      return errorResponse(
        context,
        403,
        'FORBIDDEN',
        'Agent management is available only in full-business mode',
      );
    }
    if (!options.database) throw new Error('Agent account listing requires a database connection');

    const query = context.req.valid('query');
    const accounts = await listAgentAccounts(options.database, query);
    return successResponse(context, accounts, agentAccountListSuccessResponseSchema);
  });
}
