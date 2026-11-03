import { subject } from '@casl/ability';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  apiHealthQuerySchema,
  apiHealthResponseSchema,
  apiHealthSuccessResponseSchema,
  type CurrentUser,
  createTicketRequestSchema,
  currentUserSuccessResponseSchema,
  ticketCreateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
  ticketIdParamsSchema,
  ticketListQuerySchema,
  ticketListSuccessResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { Scalar } from '@scalar/hono-api-reference';
import type { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { type CurrentUserResolver, requireActiveUser } from './auth/identity.js';
import type { AuthHandler } from './auth/index.js';
import { defineBusinessAbility } from './authorization/ability.js';
import { readOnlyBusinessWriteResponse } from './http/business-write.js';
import {
  type ApiEnv,
  apiErrorBoundaryMiddleware,
  createdResponse,
  errorResponse,
  handleApiError,
  notFoundResponse,
  requestIdMiddleware,
  successResponse,
} from './http/responses.js';
import { apiValidationHook } from './http/validation.js';
import { createTicket } from './tickets/create-ticket.js';
import { listTickets } from './tickets/list-tickets.js';
import { readTicketDetail } from './tickets/read-ticket.js';

type CreateAppOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed?: boolean;
};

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
  options: CreateAppOptions = {},
) {
  const app = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const businessWritesAllowed = options.businessWritesAllowed ?? true;
  const requireCustomerTicketCreation: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('create', 'Ticket')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    await next();
  };
  const requireWritableBusinessMode: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const restriction = readOnlyBusinessWriteResponse(context, businessWritesAllowed);
    if (restriction) return restriction;
    await next();
  };
  const currentUserRoute = createRoute({
    method: 'get',
    path: '/api/v1/me',
    tags: ['Identity'],
    summary: 'Get the current authenticated user',
    middleware: requireActiveUser(resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: currentUserSuccessResponseSchema } },
        description: 'The active authenticated user, fixed role, and business write mode.',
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
  const currentUserApp = healthApp.openapi(currentUserRoute, (context) => {
    const currentUser = context.get('currentUser') satisfies CurrentUser;
    return successResponse(
      context,
      { ...currentUser, businessWritesAllowed },
      currentUserSuccessResponseSchema,
    );
  });

  const ticketListRoute = createRoute({
    method: 'get',
    path: '/api/v1/tickets',
    tags: ['Tickets'],
    summary: 'List tickets within the authenticated role scope',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { query: ticketListQuerySchema },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketListSuccessResponseSchema } },
        description: 'The caller’s authorized page, status counts, and pagination details.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The page, page size, status, or query parameters are invalid.',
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
  const ticketListApp = currentUserApp.openapi(ticketListRoute, async (context) => {
    if (!options.database) throw new Error('Ticket listing requires a database connection');
    const currentUser = context.get('currentUser');
    const list = await listTickets(options.database, currentUser, context.req.valid('query'));
    return successResponse(context, list, ticketListSuccessResponseSchema);
  });

  const createTicketRoute = createRoute({
    method: 'post',
    path: '/api/v1/tickets',
    tags: ['Tickets'],
    summary: 'Create a Customer ticket and assign the next Active Agent',
    middleware: [
      requireActiveUser(resolveCurrentUser),
      requireCustomerTicketCreation,
      requireWritableBusinessMode,
    ],
    request: {
      body: {
        content: { 'application/json': { schema: createTicketRequestSchema } },
        required: true,
      },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: ticketCreateSuccessResponseSchema } },
        description: 'The ticket and its initial Public Reply were created.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The request body is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The caller cannot create tickets or the deployment is read only.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketCreateApp = ticketListApp.openapi(createTicketRoute, async (context) => {
    if (!options.database) throw new Error('Ticket creation requires a database connection');
    const created = await createTicket(
      options.database,
      context.get('currentUser').id,
      context.req.valid('json'),
    );
    return createdResponse(context, created, ticketCreateSuccessResponseSchema);
  });

  const ticketDetailRoute = createRoute({
    method: 'get',
    path: '/api/v1/tickets/{ticketId}',
    tags: ['Tickets'],
    summary: 'Read an authorized ticket detail',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { params: ticketIdParamsSchema },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketDetailSuccessResponseSchema } },
        description: 'The ticket detail visible to the authenticated user.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketDetailApp = ticketCreateApp.openapi(ticketDetailRoute, async (context) => {
    if (!options.database) throw new Error('Ticket detail requires a database connection');
    const currentUser = context.get('currentUser');
    const scoped = await readTicketDetail(
      options.database,
      context.req.valid('param').ticketId,
      currentUser,
    );
    if (!scoped) return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('read', subject('Ticket', scoped.resource))) {
      return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');
    }

    return successResponse(context, scoped.detail, ticketDetailSuccessResponseSchema);
  });

  ticketDetailApp.doc('/api/v1/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'Support Desk Lite API',
      version: 'v1',
      description: 'Versioned Support Desk Lite business API contracts.',
    },
  });
  const documentedApp = ticketDetailApp.get('/reference', Scalar({ url: '/api/v1/openapi.json' }));

  return documentedApp;
}

export type ApiApp = ReturnType<typeof createApp>;
