import { subject } from '@casl/ability';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  type TicketAnalysisSubmission,
  ticketAnalysisSubmissionSuccessResponseSchema,
  ticketIdParamsSchema,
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
} from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { openApiExamples } from '../openapi/examples.js';
import { readTicketResource } from '../tickets/read-ticket-resource.js';
import { enqueueTicketAnalysis, type TicketAnalysisQueue } from './enqueue-ticket-analysis.js';
import { resubmitTicketAnalysis } from './resubmit-ticket-analysis.js';

type TicketAnalysisRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  analysisQueue: TicketAnalysisQueue | undefined;
  resolveCurrentUser: CurrentUserResolver;
};

/** Owns the manual analysis resubmission HTTP operation and its contract. */
export function createTicketAnalysisRouter(options: TicketAnalysisRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { businessWritesAllowed, resolveCurrentUser } = options;

  const ticketAnalysisResubmissionRoute = createRoute({
    method: 'post',
    path: '/tickets/{ticketId}/analysis-submissions',
    tags: ['Analysis'],
    operationId: 'resubmitTicketAnalysis',
    summary: 'Resubmit a finally failed analysis for an authorized ticket',
    description:
      'Only the current authorized Agent/Admin may resubmit a finally failed analysis for a non-Closed ticket in writable mode. Pending, processing, completed, duplicate, unauthorized, or stale operations are rejected. A successful request queues the normal Worker job; it does not call the provider from this request.',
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
        description: 'The caller cannot resubmit analysis or the deployment is read only.',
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
                summary: 'Analysis is not finally failed or state changed',
                value: openApiExamples.errors.stateConflict,
              },
            },
          },
        },
        description: 'The latest analysis is not failed, the ticket is Closed, or state changed.',
      },
      500: {
        content: {
          'application/json': {
            schema: apiErrorResponseSchema,
            examples: {
              unexpectedFailure: {
                summary: 'Generic server error; internal diagnostics are not returned',
                value: openApiExamples.errors.unexpectedFailure,
              },
            },
          },
        },
        description: 'The API could not handle the request.',
      },
    },
  });
  const ticketAnalysisApp = router.openapi(ticketAnalysisResubmissionRoute, async (context) => {
    if (!options.database) throw new Error('Ticket analysis resubmission requires a database');
    const currentUser = context.get('currentUser');
    const ticketId = context.req.valid('param').ticketId;
    const resource = await readTicketResource(options.database, ticketId, currentUser);
    if (!resource) return notFoundResponse(context);

    const ability = defineBusinessAbility(currentUser);
    if (!ability.can('read', subject('Ticket', resource))) return notFoundResponse(context);
    if (resource.status === 'closed') {
      return errorResponse(context, 409, 'CONFLICT', 'Closed tickets cannot be changed');
    }
    if (!ability.can('resubmitAnalysis', subject('Ticket', resource))) {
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
    const detectedFailure = await enqueueTicketAnalysis({
      database: options.database,
      analysisQueue: options.analysisQueue,
      ticketId,
      submissionId: submission.submissionId,
    });
    if (detectedFailure) {
      submission = {
        ...submission,
        status: 'failed',
        failureReason: detectedFailure.failureReason,
        createdAt: detectedFailure.createdAt.toISOString(),
      };
    }

    return createdResponse(context, submission, ticketAnalysisSubmissionSuccessResponseSchema);
  });

  return ticketAnalysisApp;
}
