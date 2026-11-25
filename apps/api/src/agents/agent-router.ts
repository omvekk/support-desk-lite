import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  agentAccountCreateRequestSchema,
  agentAccountCreateSuccessResponseSchema,
  agentAccountListQuerySchema,
  agentAccountListSuccessResponseSchema,
  apiErrorResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import type { AuthInstance } from '../auth/index.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { type ApiEnv, createdResponse, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { createAgentAccount } from './create-agent-account.js';
import { listAgentAccounts } from './list-agent-accounts.js';

type AgentRouterOptions = {
  auth?: AuthInstance;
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

  const listRouter = router.openapi(listRoute, async (context) => {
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

  const createAgentRoute = createRoute({
    method: 'post',
    path: '/agents',
    operationId: 'createAgentAccount',
    tags: ['Agent Management'],
    summary: 'Create an Active Agent account',
    description:
      'A full-business Admin creates an Active Agent with an initial password. The password is used only to create the Better Auth credential and is never returned.',
    request: {
      body: {
        content: { 'application/json': { schema: agentAccountCreateRequestSchema } },
        required: true,
      },
    },
    middleware: requireActiveUser(options.resolveCurrentUser),
    responses: {
      201: {
        content: { 'application/json': { schema: agentAccountCreateSuccessResponseSchema } },
        description: 'The Active Agent account was created.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The name, login email, or initial password is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins in full-business mode can create Agent accounts.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Another account already uses the login email.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not create the Agent account.',
      },
    },
  });

  return listRouter.openapi(createAgentRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('create', 'AgentAccount')) {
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
    if (!options.auth) throw new Error('Agent account creation requires Better Auth');
    if (!options.database) throw new Error('Agent account creation requires a database connection');

    const created = await createAgentAccount(
      options.database,
      options.auth,
      context.req.valid('json'),
    );
    return createdResponse(context, created, agentAccountCreateSuccessResponseSchema);
  });
}
