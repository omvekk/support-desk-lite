import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  agentAccountCreateRequestSchema,
  agentAccountCreateSuccessResponseSchema,
  agentAccountDisableSuccessResponseSchema,
  agentAccountEnableSuccessResponseSchema,
  agentAccountIdParamsSchema,
  agentAccountListQuerySchema,
  agentAccountListSuccessResponseSchema,
  agentAccountPasswordResetRequestSchema,
  agentAccountPasswordResetSuccessResponseSchema,
  agentAccountUpdateRequestSchema,
  agentAccountUpdateSuccessResponseSchema,
  apiErrorResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import type { AuthInstance } from '../auth/index.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { type ApiEnv, createdResponse, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { createAgentAccount } from './create-agent-account.js';
import { disableAgentAccount } from './disable-agent-account.js';
import { enableAgentAccount } from './enable-agent-account.js';
import { listAgentAccounts } from './list-agent-accounts.js';
import { resetAgentAccountPassword, updateAgentAccount } from './update-agent-account.js';

type AgentRouterOptions = {
  auth?: AuthInstance;
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns the Admin-only Agent account management contracts and handlers. */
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

  const createdRouter = listRouter.openapi(createAgentRoute, async (context) => {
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

  const updateAgentRoute = createRoute({
    method: 'patch',
    path: '/agents/{agentId}',
    operationId: 'updateAgentAccount',
    tags: ['Agent Management'],
    summary: 'Update an Agent profile',
    description:
      'A full-business Admin can update the name or login email of an Active or Disabled Agent. A login email change invalidates all of the Agent’s existing sessions; a name-only change preserves them.',
    request: {
      params: agentAccountIdParamsSchema,
      body: {
        content: { 'application/json': { schema: agentAccountUpdateRequestSchema } },
        required: true,
      },
    },
    middleware: requireActiveUser(options.resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: agentAccountUpdateSuccessResponseSchema } },
        description: 'The Agent profile was updated. Credential data is never returned.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The profile fields are invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins in full-business mode can update Agent profiles.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The requested Agent account was not found.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Another account already uses the login email.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not update the Agent profile.',
      },
      503: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description:
          'The profile was saved, but Better Auth could not confirm that all existing sessions were revoked.',
      },
    },
  });

  const updatedRouter = createdRouter.openapi(updateAgentRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'AgentAccount')) {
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
    if (!options.database) throw new Error('Agent profile updates require a database connection');

    const { agent, emailChanged } = await updateAgentAccount(
      options.database,
      context.req.valid('param').agentId,
      context.req.valid('json'),
    );
    if (emailChanged) {
      if (!options.auth) throw new Error('Agent session revocation requires Better Auth');
      const authContext = await options.auth.$context;
      try {
        await authContext.internalAdapter.deleteUserSessions(agent.id);
      } catch {
        return errorResponse(
          context,
          503,
          'SESSION_REVOCATION_FAILED',
          'The profile was saved, but the Agent’s existing sessions could not be fully revoked.',
        );
      }
    }
    return successResponse(context, agent, agentAccountUpdateSuccessResponseSchema);
  });

  const resetPasswordRoute = createRoute({
    method: 'post',
    path: '/agents/{agentId}/password',
    operationId: 'resetAgentAccountPassword',
    tags: ['Agent Management'],
    summary: 'Reset an Agent password',
    description:
      'A full-business Admin sets a replacement password on an Active or Disabled Agent. The password is write-only and all existing sessions are invalidated after the reset succeeds.',
    request: {
      params: agentAccountIdParamsSchema,
      body: {
        content: { 'application/json': { schema: agentAccountPasswordResetRequestSchema } },
        required: true,
      },
    },
    middleware: requireActiveUser(options.resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: agentAccountPasswordResetSuccessResponseSchema } },
        description: 'The replacement password was saved and existing Agent sessions were revoked.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The replacement password is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins in full-business mode can reset Agent passwords.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The requested Agent account or credential was not found.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not reset the Agent password.',
      },
      503: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description:
          'The password was saved, but Better Auth could not confirm that all existing sessions were revoked.',
      },
    },
  });

  const disableAgentRoute = createRoute({
    method: 'post',
    path: '/agents/{agentId}/disable',
    operationId: 'disableAgentAccount',
    tags: ['Agent Management'],
    summary: 'Disable an Agent and release non-Closed tickets',
    description:
      'A full-business Admin disables an Active Agent, revokes the Agent’s database sessions, and unassigns every ticket still assigned to that Agent in a non-Closed state. The account, sessions, assignments, and internal handoff events commit in one database transaction. A repeated request for an already Disabled Agent reports zero newly released tickets.',
    request: { params: agentAccountIdParamsSchema },
    middleware: requireActiveUser(options.resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: agentAccountDisableSuccessResponseSchema } },
        description: 'The account is Disabled and the actual number of released tickets.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins in full-business mode can disable Agent accounts.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The requested Agent account was not found.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The account and ticket handoff could not be committed.',
      },
    },
  });

  const disabledRouter = updatedRouter.openapi(disableAgentRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('disable', 'AgentAccount')) {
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
    if (!options.database)
      throw new Error('Agent account disablement requires a database connection');

    const result = await disableAgentAccount(
      options.database,
      currentUser.id,
      context.req.valid('param').agentId,
    );
    return successResponse(context, result, agentAccountDisableSuccessResponseSchema);
  });

  const enableAgentRoute = createRoute({
    method: 'post',
    path: '/agents/{agentId}/enable',
    operationId: 'enableAgentAccount',
    tags: ['Agent Management'],
    summary: 'Re-enable a Disabled Agent',
    description:
      'A full-business Admin can re-enable a Disabled Agent. The operation restores sign-in and eligibility for future manual and Round Robin assignments. The Agent must sign in again; previously revoked sessions stay invalid, and existing ticket assignments and history are unchanged.',
    request: { params: agentAccountIdParamsSchema },
    middleware: requireActiveUser(options.resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: agentAccountEnableSuccessResponseSchema } },
        description: 'The Agent account is Active and can sign in and receive future assignments.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins in full-business mode can re-enable Agent accounts.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The requested Agent account was not found.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The Agent account could not be re-enabled.',
      },
    },
  });

  const enabledRouter = disabledRouter.openapi(enableAgentRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('enable', 'AgentAccount')) {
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
    if (!options.database)
      throw new Error('Agent account re-enablement requires a database connection');

    const result = await enableAgentAccount(options.database, context.req.valid('param').agentId);
    return successResponse(context, result, agentAccountEnableSuccessResponseSchema);
  });

  return enabledRouter.openapi(resetPasswordRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'AgentAccount')) {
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
    if (!options.auth) throw new Error('Agent password reset requires Better Auth');
    if (!options.database) throw new Error('Agent password reset requires a database connection');

    const agent = await resetAgentAccountPassword(
      options.database,
      options.auth,
      context.req.valid('param').agentId,
      context.req.valid('json'),
    );
    const authContext = await options.auth.$context;
    try {
      await authContext.internalAdapter.deleteUserSessions(agent.id);
    } catch {
      return errorResponse(
        context,
        503,
        'SESSION_REVOCATION_FAILED',
        'The password was saved, but the Agent’s existing sessions could not be fully revoked.',
      );
    }
    return successResponse(context, agent, agentAccountPasswordResetSuccessResponseSchema);
  });
}
