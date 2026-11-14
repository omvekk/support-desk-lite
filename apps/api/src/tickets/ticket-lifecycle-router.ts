import { subject } from '@casl/ability';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  createTicketStatusChangeRequestSchema,
  ticketIdParamsSchema,
  ticketStateChangeSuccessResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { readOnlyBusinessWriteFailure } from '../http/business-write.js';
import {
  type ApiEnv,
  errorResponse,
  notFoundResponse,
  successResponse,
} from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { openApiExamples } from '../openapi/examples.js';
import { closeResolvedTicket, startOrReopenTicket } from './change-ticket-status.js';
import { readTicketResource } from './read-ticket-resource.js';

type TicketLifecycleRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns ticket status transitions and Customer resolution confirmation. */
export function createTicketLifecycleRouter(options: TicketLifecycleRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { businessWritesAllowed, resolveCurrentUser } = options;

  const ticketStartWorkRoute = createRoute({
    method: 'patch',
    path: '/tickets/{ticketId}/status',
    tags: ['Lifecycle'],
    operationId: 'startTicketWork',
    summary: 'Start or resume work on an authorized ticket',
    description:
      'Authorized staff can move an accessible ticket to `in_progress`. The server rechecks role, assignment, lifecycle state, and read-only mode when the write executes.',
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
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              publicReadOnly: {
                summary: 'Business writes are disabled for this deployment',
                value: openApiExamples.errors.publicReadOnly,
              },
            },
          },
        },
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
  const ticketStatusApp = router.openapi(ticketStartWorkRoute, async (context) => {
    if (!options.database) throw new Error('Ticket status changes require a database connection');
    const currentUser = context.get('currentUser');
    const ticketId = context.req.valid('param').ticketId;
    const resource = await readTicketResource(options.database, ticketId, currentUser);
    if (!resource) return notFoundResponse(context);

    const writeRestriction = readOnlyBusinessWriteFailure(businessWritesAllowed);
    if (writeRestriction) {
      return errorResponse(
        context,
        writeRestriction.status,
        writeRestriction.code,
        writeRestriction.message,
      );
    }
    if (resource.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot change status');
    }

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('changeStatus', subject('Ticket', resource))) {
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
    path: '/tickets/{ticketId}/close',
    tags: ['Lifecycle'],
    operationId: 'closeResolvedTicket',
    summary: 'Confirm resolution and close the owning Customer ticket',
    description:
      'Only the ticket-owning Customer can close a ticket after it reaches `resolved`. The successful transition is `resolved` → `closed`; `closed` is terminal and read only. The server rechecks ownership, state, and deployment write mode.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { params: ticketIdParamsSchema },
    responses: {
      200: {
        content: {
          'application/json': {
            schema: ticketStateChangeSuccessResponseSchema,
            examples: {
              customerClosedResolvedTicket: {
                summary: 'Customer confirms a Resolved ticket',
                value: openApiExamples.closeResolvedTicket,
              },
            },
          },
        },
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
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              stateConflict: {
                summary: 'Ticket is not Resolved',
                value: openApiExamples.errors.notResolved,
              },
              concurrentChange: {
                summary: 'Ticket changed before the conditional close committed',
                value: openApiExamples.errors.concurrentChange,
              },
            },
          },
        },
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
    const resource = await readTicketResource(options.database, ticketId, currentUser);
    if (!resource) return notFoundResponse(context);

    const writeRestriction = readOnlyBusinessWriteFailure(businessWritesAllowed);
    if (writeRestriction) {
      return errorResponse(
        context,
        writeRestriction.status,
        writeRestriction.code,
        writeRestriction.message,
      );
    }
    if (resource.status !== 'resolved') {
      const message =
        resource.status === 'closed'
          ? 'Closed tickets cannot be changed'
          : 'Only Resolved tickets can be closed';
      return errorResponse(context, 409, 'CONFLICT', message);
    }

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('close', subject('Ticket', resource))) {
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

  return ticketLifecycleApp;
}
