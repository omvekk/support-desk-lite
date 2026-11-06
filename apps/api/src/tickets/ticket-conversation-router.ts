import { subject } from '@casl/ability';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  createInternalNoteRequestSchema,
  publicReplyOperationRequestSchema,
  ticketIdParamsSchema,
  ticketInternalNoteSuccessResponseSchema,
  ticketMessagesQuerySchema,
  ticketMessagesSuccessResponseSchema,
  ticketPublicReplySuccessResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { readOnlyBusinessWriteFailure } from '../http/business-write.js';
import {
  type ApiEnv,
  createdResponse,
  errorResponse,
  notFoundResponse,
  successResponse,
} from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { createInternalNote } from './create-internal-note.js';
import { readTicketMessages } from './read-ticket-messages.js';
import { readTicketResource } from './read-ticket-resource.js';
import { sendPublicReply } from './send-public-reply.js';

type TicketConversationRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns public message reads, Public Replies, and Internal Note writes. */
export function createTicketConversationRouter(options: TicketConversationRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { businessWritesAllowed, resolveCurrentUser } = options;

  const ticketMessagesRoute = createRoute({
    method: 'get',
    path: '/tickets/{ticketId}/messages',
    tags: ['Conversations'],
    operationId: 'listTicketMessages',
    summary: 'List public messages and authorized staff messages for a ticket',
    description:
      'Returns only the conversation visibility allowed for the current role and ticket scope. Customer DTOs omit Internal Notes; authorized staff DTOs include each message visibility.',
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
  const ticketMessagesApp = router.openapi(ticketMessagesRoute, async (context) => {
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
    path: '/tickets/{ticketId}/messages',
    tags: ['Conversations'],
    operationId: 'sendPublicReply',
    summary: 'Send a Public Reply, optionally with an allowed support status transition',
    description:
      'Creates an explicitly submitted Public Reply after server authorization. Customers may reopen a Resolved ticket; staff may use the supported reply intent to move it to Waiting Customer or Resolved. Closed tickets and read-only deployments reject writes.',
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
    const resource = await readTicketResource(options.database, ticketId, currentUser);
    if (!resource) return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');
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
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot receive replies');
    }
    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('reply', subject('Ticket', resource))) {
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
    path: '/tickets/{ticketId}/internal-notes',
    tags: ['Conversations'],
    operationId: 'addInternalNote',
    summary: 'Add an Internal Note to an authorized ticket',
    description:
      'Adds a staff-only note through the normal authorized business operation. Notes are never returned to Customers. Closed tickets and read-only deployments reject writes.',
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
    const resource = await readTicketResource(options.database, ticketId, currentUser);
    if (!resource) return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');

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
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'Closed tickets cannot receive Internal Notes',
      );
    }

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('addInternalNote', subject('Ticket', resource))) {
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

  return ticketNotesApp;
}
