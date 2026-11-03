import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  apiHealthQuerySchema,
  apiHealthResponseSchema,
  apiHealthSuccessResponseSchema,
  type CurrentUser,
  currentUserSuccessResponseSchema,
} from '@repo/contracts';
import { Scalar } from '@scalar/hono-api-reference';
import { cors } from 'hono/cors';
import { type CurrentUserResolver, requireActiveUser } from './auth/identity.js';
import type { AuthHandler } from './auth/index.js';
import {
  type ApiEnv,
  apiErrorBoundaryMiddleware,
  handleApiError,
  notFoundResponse,
  requestIdMiddleware,
  successResponse,
} from './http/responses.js';
import { apiValidationHook } from './http/validation.js';

const healthRoute = createRoute({
  method: 'get',
  path: '/api/v1/health',
  tags: ['Health'],
  summary: 'Check the business API version',
  request: { query: apiHealthQuerySchema },
  responses: {
    200: {
      content: { 'application/json': { schema: apiHealthSuccessResponseSchema } },
      description: 'The API is healthy.',
    },
    400: {
      content: { 'application/json': { schema: apiErrorResponseSchema } },
      description: 'The query parameters are invalid.',
    },
    500: {
      content: { 'application/json': { schema: apiErrorResponseSchema } },
      description: 'The API could not handle the request.',
    },
  },
});

// Ticket 02 requires session access for sign-in, sign-out and session checks;
// profile, credential, account, OAuth and session-management endpoints remain
// unavailable. Keep this Hono boundary in sync with createAuth.disabledPaths.
const allowedAuthRequests = new Set([
  'GET /api/auth/get-session',
  'POST /api/auth/sign-in/email',
  'POST /api/auth/sign-out',
]);

export function createApp(
  webOrigin: string,
  authHandler: AuthHandler,
  resolveCurrentUser: CurrentUserResolver = async () => null,
) {
  const app = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const currentUserRoute = createRoute({
    method: 'get',
    path: '/api/v1/me',
    tags: ['Identity'],
    summary: 'Get the current authenticated user',
    middleware: requireActiveUser(resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: currentUserSuccessResponseSchema } },
        description: 'The active authenticated user and their fixed role.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  app.use('*', requestIdMiddleware);
  app.use(
    '/api/*',
    cors({
      origin: webOrigin,
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type'],
      exposeHeaders: ['X-Request-Id'],
      credentials: true,
    }),
  );
  app.use('/api/*', apiErrorBoundaryMiddleware);
  app.onError(handleApiError);
  app.notFound(notFoundResponse);
  app.all('/api/auth/*', (context) => {
    const requestKey = `${context.req.method} ${new URL(context.req.url).pathname}`;
    if (!allowedAuthRequests.has(requestKey)) {
      return new Response('Not Found', { status: 404 });
    }

    const headers = new Headers(context.req.raw.headers);
    headers.delete('x-forwarded-for');
    const directPeer = context.env?.incoming?.socket?.remoteAddress;
    if (directPeer) headers.set('x-forwarded-for', directPeer);

    return authHandler(new Request(context.req.raw, { headers }));
  });
  app.get('/health', (context) => context.json({ status: 'ok' as const }));
  const healthApp = app.openapi(healthRoute, (context) =>
    successResponse(
      context,
      apiHealthResponseSchema.parse({ status: 'ok', apiVersion: 'v1' }),
      apiHealthSuccessResponseSchema,
    ),
  );
  const currentUserApp = healthApp.openapi(currentUserRoute, (context) =>
    successResponse(
      context,
      context.get('currentUser') satisfies CurrentUser,
      currentUserSuccessResponseSchema,
    ),
  );
  currentUserApp.doc('/api/v1/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'Support Desk Lite API',
      version: 'v1',
      description: 'Versioned Support Desk Lite business API contracts.',
    },
  });
  const documentedApp = currentUserApp.get('/reference', Scalar({ url: '/api/v1/openapi.json' }));

  return documentedApp;
}

export type ApiApp = ReturnType<typeof createApp>;
