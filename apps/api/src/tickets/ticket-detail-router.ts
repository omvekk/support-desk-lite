import { subject } from '@casl/ability';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  ticketAssignableAgentsSuccessResponseSchema,
  ticketAssigneeUpdateRequestSchema,
  ticketAssigneeUpdateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
  ticketFieldsUpdateRequestSchema,
  ticketFieldsUpdateSuccessResponseSchema,
  ticketIdParamsSchema,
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
import { listAssignableAgents } from './list-assignable-agents.js';
import { readTicketDetail } from './read-ticket.js';
import { updateTicketAssignee } from './update-ticket-assignee.js';
import { updateTicketFields } from './update-ticket-fields.js';

type TicketDetailRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns ticket detail, assignment, and manually confirmed field operations. */
export function createTicketDetailRouter(options: TicketDetailRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { businessWritesAllowed, resolveCurrentUser } = options;

  const ticketDetailRoute = createRoute({
    method: 'get',
    path: '/tickets/{ticketId}',
    tags: ['Tickets'],
    operationId: 'getTicketDetail',
    summary: 'Read an authorized ticket detail',
    description:
      'Returns a Customer DTO for the owner or a staff DTO for an authorized Agent/Admin. Customer responses omit staff-only assignment identifiers, priority, analysis, and internal events; staff responses never widen the caller’s server-side ticket scope.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { params: ticketIdParamsSchema },
    responses: {
      200: {
        content: {
          'application/json': {
            schema: ticketDetailSuccessResponseSchema,
            examples: {
              customerTicketDetail: {
                summary: 'Customer DTO with public lifecycle events only',
                value: openApiExamples.customerTicketDetail,
              },
              staffTicketDetail: {
                summary: 'Authorized Agent DTO with staff-only analysis fields',
                value: openApiExamples.staffTicketDetail,
              },
            },
          },
        },
        description: 'The ticket detail visible to the authenticated user.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required.',
      },
      404: {
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              outsideRoleScope: {
                summary: 'Missing or out-of-scope ticket',
                value: openApiExamples.errors.outsideRoleScope,
              },
            },
          },
        },
        description: 'The ticket is outside the caller’s resource scope or does not exist.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketDetailApp = router.openapi(ticketDetailRoute, async (context) => {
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
    path: '/tickets/{ticketId}/assignees',
    tags: ['Tickets'],
    operationId: 'listAssignableAgents',
    summary: 'List Active Agents available for Admin assignment',
    description:
      'Only an authorized Admin may list eligible Active Agents for an accessible, non-Closed ticket. The response contains only Agent IDs and display names.',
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
    path: '/tickets/{ticketId}/assignee',
    tags: ['Tickets'],
    operationId: 'updateTicketAssignee',
    summary: 'Assign, reassign, or unassign a ticket as an Admin',
    description:
      'Only an Admin can change assignment. Set `assigneeId` to an Active Agent ID, or `null` to unassign. The API rechecks access and ticket state at write time; closed and read-only deployments reject changes.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: ticketIdParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: ticketAssigneeUpdateRequestSchema,
            examples: {
              assignAgent: {
                summary: 'Assign an eligible Agent',
                value: openApiExamples.assignAgent,
              },
            },
          },
        },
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
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              forbiddenAction: {
                summary: 'Caller is not an Admin',
                value: openApiExamples.errors.forbiddenAction,
              },
              publicReadOnly: {
                summary: 'Business writes are disabled for this deployment',
                value: openApiExamples.errors.publicReadOnly,
              },
            },
          },
        },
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
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              invalidAssignee: {
                summary: 'Assignee is not an Active Agent',
                value: openApiExamples.errors.invalidAssignee,
              },
            },
          },
        },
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
    path: '/tickets/{ticketId}/fields',
    tags: ['Tickets'],
    operationId: 'updateTicketFields',
    summary: 'Manually confirm ticket category and priority fields',
    description:
      'Authorized staff can manually set the API category and/or priority values. The API returns independent confirmation flags; changing the UI language never changes these values.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: ticketIdParamsSchema,
      body: {
        content: {
          'application/json': {
            schema: ticketFieldsUpdateRequestSchema,
            examples: {
              confirmFields: {
                summary: 'Confirm the technical category and high priority',
                value: openApiExamples.confirmFields,
              },
            },
          },
        },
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

  return ticketFieldsApp;
}
