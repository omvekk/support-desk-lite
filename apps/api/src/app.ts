import { subject } from '@casl/ability';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  apiHealthQuerySchema,
  apiHealthResponseSchema,
  apiHealthSuccessResponseSchema,
  type CurrentUser,
  createInternalNoteRequestSchema,
  createTicketRequestSchema,
  createTicketStatusChangeRequestSchema,
  currentUserSuccessResponseSchema,
  publicReplyOperationRequestSchema,
  type TicketAnalysisSubmission,
  ticketAnalysisSubmissionSuccessResponseSchema,
  ticketAssignableAgentsSuccessResponseSchema,
  ticketAssigneeUpdateRequestSchema,
  ticketAssigneeUpdateSuccessResponseSchema,
  ticketCreateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
  ticketFieldsUpdateRequestSchema,
  ticketFieldsUpdateSuccessResponseSchema,
  ticketIdParamsSchema,
  ticketInternalNoteSuccessResponseSchema,
  ticketListQuerySchema,
  ticketListSuccessResponseSchema,
  ticketMessagesQuerySchema,
  ticketMessagesSuccessResponseSchema,
  ticketPublicReplySuccessResponseSchema,
  ticketStateChangeSuccessResponseSchema,
} from '@repo/contracts';
import { type DatabaseClient, ticketAnalysis } from '@repo/db';
import { Scalar } from '@scalar/hono-api-reference';
import { and, eq } from 'drizzle-orm';
import type { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { resubmitTicketAnalysis } from './analysis/resubmit-ticket-analysis.js';
import { type CurrentUserResolver, requireActiveUser } from './auth/identity.js';
import type { AuthHandler } from './auth/index.js';
import { defineBusinessAbility } from './authorization/ability.js';
import {
  readOnlyBusinessWriteFailure,
  readOnlyBusinessWriteResponse,
} from './http/business-write.js';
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
import { closeResolvedTicket, startOrReopenTicket } from './tickets/change-ticket-status.js';
import { createInternalNote } from './tickets/create-internal-note.js';
import { createTicket } from './tickets/create-ticket.js';
import { listAssignableAgents } from './tickets/list-assignable-agents.js';
import { listTickets } from './tickets/list-tickets.js';
import { readTicketDetail } from './tickets/read-ticket.js';
import { readTicketMessages } from './tickets/read-ticket-messages.js';
import { sendPublicReply } from './tickets/send-public-reply.js';
import { updateTicketAssignee } from './tickets/update-ticket-assignee.js';
import { updateTicketFields } from './tickets/update-ticket-fields.js';

type CreateAppOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed?: boolean;
  analysisQueue?: {
    add(
      name: 'analyze-ticket',
      data: { ticketId: string; submissionId: string },
      options?: { jobId: string },
    ): Promise<unknown>;
  };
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
    const { analysisSubmissionId, ...created } = await createTicket(
      options.database,
      context.get('currentUser').id,
      context.req.valid('json'),
    );
    try {
      if (!options.analysisQueue) throw new Error('Analysis queue is unavailable');
      await options.analysisQueue.add(
        'analyze-ticket',
        { ticketId: created.id, submissionId: analysisSubmissionId },
        { jobId: analysisSubmissionId },
      );
    } catch {
      try {
        await options.database
          .update(ticketAnalysis)
          .set({
            status: 'failed',
            failureReason: 'provider_unavailable',
            finishedAt: new Date(),
          })
          .where(
            and(eq(ticketAnalysis.id, analysisSubmissionId), eq(ticketAnalysis.status, 'pending')),
          );
      } catch {
        // Ticket creation is already committed; queue status persistence is best effort.
      }
    }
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

  const assignableAgentsRoute = createRoute({
    method: 'get',
    path: '/api/v1/tickets/{ticketId}/assignees',
    tags: ['Tickets'],
    summary: 'List Active Agents available for Admin assignment',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { params: ticketIdParamsSchema },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketAssignableAgentsSuccessResponseSchema } },
        description: 'The eligible Active Agents, with only their ID and display name.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket identifier is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only an Admin can list assignable Agents.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Closed tickets cannot be reassigned.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketAssigneesApp = ticketDetailApp.openapi(assignableAgentsRoute, async (context) => {
    if (!options.database)
      throw new Error('Assignable Agent lookup requires a database connection');
    const result = await listAssignableAgents(
      options.database,
      context.req.valid('param').ticketId,
      context.get('currentUser'),
    );
    if (result.status === 'not_found') return notFoundResponse(context);
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (result.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot be reassigned');
    }
    return successResponse(context, result.result, ticketAssignableAgentsSuccessResponseSchema);
  });

  const updateAssigneeRoute = createRoute({
    method: 'patch',
    path: '/api/v1/tickets/{ticketId}/assignee',
    tags: ['Tickets'],
    summary: 'Assign, reassign, or unassign a ticket as an Admin',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: ticketIdParamsSchema,
      body: {
        content: { 'application/json': { schema: ticketAssigneeUpdateRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketAssigneeUpdateSuccessResponseSchema } },
        description: 'The assignment and internal assigned event were committed atomically.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket identifier or assignment request is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only an Admin can assign tickets or the deployment is read only.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is Closed or a concurrent change prevented the assignment.',
      },
      422: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The requested assignee is not an Active Agent.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketAssignmentApp = ticketAssigneesApp.openapi(updateAssigneeRoute, async (context) => {
    if (!options.database) throw new Error('Ticket assignment requires a database connection');
    const result = await updateTicketAssignee(
      options.database,
      context.req.valid('param').ticketId,
      context.get('currentUser'),
      context.req.valid('json'),
      businessWritesAllowed,
    );
    if (result.status === 'not_found') return notFoundResponse(context);
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (result.status === 'read_only') {
      const writeRestriction = readOnlyBusinessWriteFailure(false);
      if (!writeRestriction) throw new Error('Read-only mode restriction was not configured');
      return errorResponse(
        context,
        writeRestriction.status,
        writeRestriction.code,
        writeRestriction.message,
      );
    }
    if (result.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot be reassigned');
    }
    if (result.status === 'invalid_assignee') {
      return errorResponse(context, 422, 'INVALID_ASSIGNEE', 'Assignee must be an Active Agent');
    }
    if (result.status === 'conflict') {
      return errorResponse(context, 409, 'CONFLICT', 'The ticket changed before assignment');
    }
    return successResponse(context, result.update, ticketAssigneeUpdateSuccessResponseSchema);
  });

  const updateTicketFieldsRoute = createRoute({
    method: 'patch',
    path: '/api/v1/tickets/{ticketId}/fields',
    tags: ['Tickets'],
    summary: 'Manually confirm ticket category and priority fields',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: ticketIdParamsSchema,
      body: {
        content: { 'application/json': { schema: ticketFieldsUpdateRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketFieldsUpdateSuccessResponseSchema } },
        description: 'Submitted values and their independent manual confirmation flags.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket identifier or field update is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The user cannot update fields or the deployment is read only.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Closed tickets cannot be updated or a concurrent change occurred.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketFieldsApp = ticketAssignmentApp.openapi(updateTicketFieldsRoute, async (context) => {
    if (!options.database) throw new Error('Ticket field update requires a database connection');
    const result = await updateTicketFields(
      options.database,
      context.req.valid('param').ticketId,
      context.get('currentUser'),
      context.req.valid('json'),
      businessWritesAllowed,
    );
    if (result.status === 'not_found') return notFoundResponse(context);
    if (result.status === 'inactive_user') {
      return errorResponse(context, 401, 'UNAUTHORIZED', 'Authentication is required');
    }
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (result.status === 'read_only') {
      const writeRestriction = readOnlyBusinessWriteFailure(false);
      if (!writeRestriction) throw new Error('Read-only mode restriction was not configured');
      return errorResponse(
        context,
        writeRestriction.status,
        writeRestriction.code,
        writeRestriction.message,
      );
    }
    if (result.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot be updated');
    }
    if (result.status === 'conflict') {
      return errorResponse(context, 409, 'CONFLICT', 'The ticket changed before field update');
    }
    return successResponse(context, result.update, ticketFieldsUpdateSuccessResponseSchema);
  });

  const ticketMessagesRoute = createRoute({
    method: 'get',
    path: '/api/v1/tickets/{ticketId}/messages',
    tags: ['Tickets'],
    summary: 'List public messages and authorized staff messages for a ticket',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: ticketIdParamsSchema,
      query: ticketMessagesQuerySchema,
    },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketMessagesSuccessResponseSchema } },
        description: 'The caller’s chronologically ordered message page and stable older cursor.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket identifier, cursor, or message limit is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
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
  const ticketMessagesApp = ticketFieldsApp.openapi(ticketMessagesRoute, async (context) => {
    if (!options.database)
      throw new Error('Ticket message retrieval requires a database connection');
    const messages = await readTicketMessages(
      options.database,
      context.req.valid('param').ticketId,
      context.get('currentUser'),
      context.req.valid('query'),
    );
    if (!messages) return notFoundResponse(context);
    return successResponse(context, messages, ticketMessagesSuccessResponseSchema);
  });

  const publicReplyRoute = createRoute({
    method: 'post',
    path: '/api/v1/tickets/{ticketId}/messages',
    tags: ['Tickets'],
    summary: 'Send a Public Reply, optionally with an allowed support status transition',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: ticketIdParamsSchema,
      body: {
        content: { 'application/json': { schema: publicReplyOperationRequestSchema } },
        required: true,
      },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: ticketPublicReplySuccessResponseSchema } },
        description:
          'The Public Reply and any Customer reopen or Staff reply-and-status transition were committed.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The request body or ticket identifier is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The caller cannot send a reply or the deployment is read only.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is Closed or a concurrent change prevented the reply.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketConversationApp = ticketMessagesApp.openapi(publicReplyRoute, async (context) => {
    if (!options.database) throw new Error('Public replies require a database connection');
    const currentUser = context.get('currentUser');
    const ticketId = context.req.valid('param').ticketId;
    const scoped = await readTicketDetail(options.database, ticketId, currentUser);
    if (!scoped) return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');
    const writeRestriction = readOnlyBusinessWriteFailure(businessWritesAllowed);
    if (writeRestriction) {
      return errorResponse(
        context,
        writeRestriction.status,
        writeRestriction.code,
        writeRestriction.message,
      );
    }

    if (scoped.detail.ticket.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot receive replies');
    }
    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('reply', subject('Ticket', scoped.resource))) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }

    const result = await sendPublicReply(
      options.database,
      ticketId,
      currentUser,
      context.req.valid('json'),
    );
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');
    }
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (result.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot receive replies');
    }
    if (result.status === 'conflict') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'The ticket changed before the reply was saved',
      );
    }

    return createdResponse(context, result.reply, ticketPublicReplySuccessResponseSchema);
  });

  const internalNoteRoute = createRoute({
    method: 'post',
    path: '/api/v1/tickets/{ticketId}/internal-notes',
    tags: ['Tickets'],
    summary: 'Add an Internal Note to an authorized ticket',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: ticketIdParamsSchema,
      body: {
        content: { 'application/json': { schema: createInternalNoteRequestSchema } },
        required: true,
      },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: ticketInternalNoteSuccessResponseSchema } },
        description: 'The Internal Note and Support activity timestamp were committed.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The request body or ticket identifier is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The caller cannot add an Internal Note or the deployment is read only.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is Closed or a concurrent change prevented the note.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketNotesApp = ticketConversationApp.openapi(internalNoteRoute, async (context) => {
    if (!options.database) throw new Error('Internal Notes require a database connection');
    const currentUser = context.get('currentUser');
    const ticketId = context.req.valid('param').ticketId;
    const scoped = await readTicketDetail(options.database, ticketId, currentUser);
    if (!scoped) return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');

    const writeRestriction = readOnlyBusinessWriteFailure(businessWritesAllowed);
    if (writeRestriction) {
      return errorResponse(
        context,
        writeRestriction.status,
        writeRestriction.code,
        writeRestriction.message,
      );
    }
    if (scoped.detail.ticket.status === 'closed') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'Closed tickets cannot receive Internal Notes',
      );
    }

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('addInternalNote', subject('Ticket', scoped.resource))) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }

    const result = await createInternalNote(
      options.database,
      ticketId,
      currentUser,
      context.req.valid('json'),
    );
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');
    }
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (result.status === 'closed') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'Closed tickets cannot receive Internal Notes',
      );
    }
    if (result.status === 'conflict') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'The ticket changed before the Internal Note was saved',
      );
    }

    return createdResponse(context, result.note, ticketInternalNoteSuccessResponseSchema);
  });

  const ticketStartWorkRoute = createRoute({
    method: 'patch',
    path: '/api/v1/tickets/{ticketId}/status',
    tags: ['Tickets'],
    summary: 'Start or resume work on an authorized ticket',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: ticketIdParamsSchema,
      body: {
        content: { 'application/json': { schema: createTicketStatusChangeRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketStateChangeSuccessResponseSchema } },
        description:
          'The status changed to In Progress and the event/activity timestamps were committed.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket identifier or requested status is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The caller cannot change status or the deployment is read only.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is Closed or a concurrent/state conflict prevented the change.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketStatusApp = ticketNotesApp.openapi(ticketStartWorkRoute, async (context) => {
    if (!options.database) throw new Error('Ticket status changes require a database connection');
    const currentUser = context.get('currentUser');
    const ticketId = context.req.valid('param').ticketId;
    const scoped = await readTicketDetail(options.database, ticketId, currentUser);
    if (!scoped) return notFoundResponse(context);

    const writeRestriction = readOnlyBusinessWriteFailure(businessWritesAllowed);
    if (writeRestriction) {
      return errorResponse(
        context,
        writeRestriction.status,
        writeRestriction.code,
        writeRestriction.message,
      );
    }
    if (scoped.detail.ticket.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot change status');
    }

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('changeStatus', subject('Ticket', scoped.resource))) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }

    const result = await startOrReopenTicket(options.database, ticketId, currentUser);
    if (result.status === 'not_found') return notFoundResponse(context);
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (result.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot change status');
    }
    if (result.status === 'conflict') {
      return errorResponse(context, 409, 'CONFLICT', 'The ticket changed before the status update');
    }
    return successResponse(context, result.change, ticketStateChangeSuccessResponseSchema);
  });

  const closeResolvedTicketRoute = createRoute({
    method: 'post',
    path: '/api/v1/tickets/{ticketId}/close',
    tags: ['Tickets'],
    summary: 'Confirm resolution and close the owning Customer ticket',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { params: ticketIdParamsSchema },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketStateChangeSuccessResponseSchema } },
        description:
          'The owning Customer closed a Resolved ticket and a state event was committed.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only the owning Customer can close a ticket or the deployment is read only.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description:
          'The ticket is not Resolved, is Closed, or a concurrent change prevented closure.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketLifecycleApp = ticketStatusApp.openapi(closeResolvedTicketRoute, async (context) => {
    if (!options.database) throw new Error('Ticket closure requires a database connection');
    const currentUser = context.get('currentUser');
    const ticketId = context.req.valid('param').ticketId;
    const scoped = await readTicketDetail(options.database, ticketId, currentUser);
    if (!scoped) return notFoundResponse(context);

    const writeRestriction = readOnlyBusinessWriteFailure(businessWritesAllowed);
    if (writeRestriction) {
      return errorResponse(
        context,
        writeRestriction.status,
        writeRestriction.code,
        writeRestriction.message,
      );
    }
    if (scoped.detail.ticket.status !== 'resolved') {
      const message =
        scoped.detail.ticket.status === 'closed'
          ? 'Closed tickets cannot be changed'
          : 'Only Resolved tickets can be closed';
      return errorResponse(context, 409, 'CONFLICT', message);
    }

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('close', subject('Ticket', scoped.resource))) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }

    const result = await closeResolvedTicket(options.database, ticketId, currentUser);
    if (result.status === 'not_found') return notFoundResponse(context);
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (result.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot be changed');
    }
    if (result.status === 'conflict') {
      return errorResponse(context, 409, 'CONFLICT', 'The ticket changed before closure');
    }
    return successResponse(context, result.change, ticketStateChangeSuccessResponseSchema);
  });

  const ticketAnalysisResubmissionRoute = createRoute({
    method: 'post',
    path: '/api/v1/tickets/{ticketId}/analysis-submissions',
    tags: ['Tickets'],
    summary: 'Resubmit a finally failed analysis for an authorized ticket',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { params: ticketIdParamsSchema },
    responses: {
      201: {
        content: { 'application/json': { schema: ticketAnalysisSubmissionSuccessResponseSchema } },
        description: 'A new analysis submission was committed and queued or marked failed.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket identifier is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The caller cannot resubmit analysis or the deployment is read only.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The latest analysis is not failed, the ticket is Closed, or state changed.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketAnalysisApp = ticketLifecycleApp.openapi(
    ticketAnalysisResubmissionRoute,
    async (context) => {
      if (!options.database) throw new Error('Ticket analysis resubmission requires a database');
      const currentUser = context.get('currentUser');
      const ticketId = context.req.valid('param').ticketId;
      const scoped = await readTicketDetail(options.database, ticketId, currentUser);
      if (!scoped) return notFoundResponse(context);

      const ability = defineBusinessAbility(currentUser);
      if (!ability.can('read', subject('Ticket', scoped.resource)))
        return notFoundResponse(context);
      if (scoped.resource.status === 'closed') {
        return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot be changed');
      }
      if (!ability.can('resubmitAnalysis', subject('Ticket', scoped.resource))) {
        return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
      }

      const writeRestriction = readOnlyBusinessWriteFailure(businessWritesAllowed);
      if (writeRestriction) {
        return errorResponse(
          context,
          writeRestriction.status,
          writeRestriction.code,
          writeRestriction.message,
        );
      }

      const result = await resubmitTicketAnalysis(
        options.database,
        ticketId,
        currentUser,
        businessWritesAllowed,
      );
      if (result.status === 'not_found') return notFoundResponse(context);
      if (result.status === 'forbidden') {
        return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
      }
      if (result.status === 'inactive_user') {
        return errorResponse(context, 401, 'UNAUTHORIZED', 'Authentication is required');
      }
      if (result.status === 'read_only') {
        return errorResponse(
          context,
          403,
          'READ_ONLY_MODE',
          'Business writes are disabled in read-only mode',
        );
      }
      if (result.status === 'closed') {
        return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot be changed');
      }
      if (result.status === 'conflict') {
        return errorResponse(
          context,
          409,
          'CONFLICT',
          'Only a finally failed analysis can be resubmitted',
        );
      }

      let submission: TicketAnalysisSubmission = result.submission;
      try {
        if (!options.analysisQueue) throw new Error('Analysis queue is unavailable');
        await options.analysisQueue.add(
          'analyze-ticket',
          { ticketId, submissionId: submission.submissionId },
          { jobId: submission.submissionId },
        );
      } catch {
        try {
          const [failed] = await options.database
            .update(ticketAnalysis)
            .set({
              status: 'failed',
              failureReason: 'provider_unavailable',
              finishedAt: new Date(),
            })
            .where(
              and(
                eq(ticketAnalysis.id, submission.submissionId),
                eq(ticketAnalysis.status, 'pending'),
              ),
            )
            .returning({
              failureReason: ticketAnalysis.failureReason,
              createdAt: ticketAnalysis.createdAt,
            });
          if (failed) {
            submission = {
              ...submission,
              status: 'failed',
              failureReason: failed.failureReason,
              createdAt: failed.createdAt.toISOString(),
            };
          }
        } catch {
          // The committed ticket and submission stay available for diagnosis.
        }
      }

      return createdResponse(context, submission, ticketAnalysisSubmissionSuccessResponseSchema);
    },
  );

  ticketAnalysisApp.doc('/api/v1/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'Support Desk Lite API',
      version: 'v1',
      description: 'Versioned Support Desk Lite business API contracts.',
    },
  });
  const documentedApp = ticketAnalysisApp.get(
    '/reference',
    Scalar({ url: '/api/v1/openapi.json' }),
  );

  return documentedApp;
}

export type ApiApp = ReturnType<typeof createApp>;
