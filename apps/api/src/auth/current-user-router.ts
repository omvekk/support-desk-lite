import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  type CurrentUser,
  currentUserSuccessResponseSchema,
} from '@repo/contracts';
import { type ApiEnv, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { openApiExamples } from '../openapi/examples.js';
import { type CurrentUserResolver, requireActiveUser } from './identity.js';

type CurrentUserRouterOptions = {
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns the current authenticated identity HTTP operation and its contract. */
export function createCurrentUserRouter(options: CurrentUserRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { businessWritesAllowed, resolveCurrentUser } = options;

  const currentUserRoute = createRoute({
    method: 'get',
    path: '/me',
    tags: ['Identity'],
    operationId: 'getCurrentUser',
    summary: 'Get the current authenticated user',
    description:
      'Returns identity and role from the active Better Auth session, plus the server-side business write capability. A browser session cookie is required; caller-supplied role values are ignored.',
    middleware: requireActiveUser(resolveCurrentUser),
    responses: {
      200: {
        content: {
          'application/json': {
            schema: currentUserSuccessResponseSchema,
            examples: {
              activeAgent: {
                summary: 'Active Agent with writes enabled',
                value: openApiExamples.currentUser,
              },
            },
          },
        },
        description: 'The active authenticated user, fixed role, and business write mode.',
      },
      401: {
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              missingSession: {
                summary: 'No active Better Auth session',
                value: openApiExamples.errors.missingSession,
              },
            },
          },
        },
        description: 'Authentication is required or the account is disabled.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  const currentUserApp = router.openapi(currentUserRoute, (context) => {
    const currentUser = context.get('currentUser') satisfies CurrentUser;
    return successResponse(
      context,
      { ...currentUser, businessWritesAllowed },
      currentUserSuccessResponseSchema,
    );
  });

  return currentUserApp;
}
