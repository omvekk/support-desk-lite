import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  createTicketRequestSchema,
  ticketCreateSuccessResponseSchema,
  ticketListQuerySchema,
  ticketListSuccessResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import type { MiddlewareHandler } from 'hono';
import {
  enqueueTicketAnalysis,
  type TicketAnalysisQueue,
} from '../analysis/enqueue-ticket-analysis.js';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { readOnlyBusinessWriteResponse } from '../http/business-write.js';
import { type ApiEnv, createdResponse, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { openApiExamples } from '../openapi/examples.js';
import { createTicket } from './create-ticket.js';
import { listTickets } from './list-tickets.js';

type TicketCollectionRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  analysisQueue: TicketAnalysisQueue | undefined;
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns the ticket list and creation HTTP operations and their contracts. */
export function createTicketCollectionRouter(options: TicketCollectionRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { resolveCurrentUser } = options;
  const requireCustomerTicketCreation: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('create', 'Ticket')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    await next();
  };
  const requireWritableBusinessMode: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const restriction = readOnlyBusinessWriteResponse(context, options.businessWritesAllowed);
    if (restriction) return restriction;
    await next();
  };

  const ticketListRoute = createRoute({
    method: 'get',
    path: '/tickets',
    tags: ['Tickets'],
    operationId: 'listTickets',
    summary: 'List tickets within the authenticated role scope',
    description:
      'Returns a stable, paginated page and counts scoped to the current Customer, Agent assignment, or Admin. All roles may filter by status and search ticket number or subject. Agent/Admin may also filter by category and priority; only Admin may filter by assignee ID or `unassigned`. Counts apply all filters except status.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { query: ticketListQuerySchema },
    responses: {
      200: {
        content: { 'application/json': { schema: ticketListSuccessResponseSchema } },
        description: 'The caller’s authorized page, status counts, and pagination details.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description:
          'The page, page size, status, category, priority, assignee, or search parameters are invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description:
          'The requested category, priority, or assignee filter is not available to this role.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketListApp = router.openapi(ticketListRoute, async (context) => {
    if (!options.database) throw new Error('Ticket listing requires a database connection');
    const currentUser = context.get('currentUser');
    const query = context.req.valid('query');
    if (
      (currentUser.role === 'customer' &&
        (query.category !== undefined || query.priority !== undefined)) ||
      (currentUser.role !== 'admin' && query.assigneeId !== undefined)
    ) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    const list = await listTickets(options.database, currentUser, query);
    return successResponse(context, list, ticketListSuccessResponseSchema);
  });

  const createTicketRoute = createRoute({
    method: 'post',
    path: '/tickets',
    tags: ['Tickets'],
    operationId: 'createTicket',
    summary: 'Create a Customer ticket and assign the next Active Agent',
    description:
      'Customers provide only the subject and original description. The API sets the initial status, category, priority, and Round Robin assignee. Requires writable business mode; public read-only deployments reject this operation.',
    middleware: [
      requireActiveUser(resolveCurrentUser),
      requireCustomerTicketCreation,
      requireWritableBusinessMode,
    ],
    request: {
      body: {
        content: {
          'application/json': {
            schema: createTicketRequestSchema,
            examples: {
              createTicket: {
                summary: 'A fictional Customer support request',
                value: openApiExamples.createTicket.request,
              },
            },
          },
        },
        required: true,
      },
    },
    responses: {
      201: {
        content: {
          'application/json': {
            schema: ticketCreateSuccessResponseSchema,
            examples: {
              createdTicket: {
                summary: 'Created with the server-managed defaults',
                value: openApiExamples.createTicket.response,
              },
            },
          },
        },
        description: 'The ticket and its initial Public Reply were created.',
      },
      400: {
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              invalidSubject: {
                summary: 'Normalized field validation issue',
                value: openApiExamples.errors.invalidSubject,
              },
            },
          },
        },
        description:
          'Malformed JSON returns `INVALID_JSON`; valid JSON that fails the shared request schema returns `VALIDATION_ERROR` and normalized field issues.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required.',
      },
      403: {
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              forbiddenAction: {
                summary: 'Role cannot create a ticket',
                value: openApiExamples.errors.forbiddenAction,
              },
              publicReadOnly: {
                summary: 'Business writes are disabled for this deployment',
                value: openApiExamples.errors.publicReadOnly,
              },
            },
          },
        },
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
    await enqueueTicketAnalysis({
      database: options.database,
      analysisQueue: options.analysisQueue,
      ticketId: created.id,
      submissionId: analysisSubmissionId,
    });
    return createdResponse(context, created, ticketCreateSuccessResponseSchema);
  });

  return ticketCreateApp;
}
