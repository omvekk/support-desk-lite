import { OpenAPIHono } from '@hono/zod-openapi';
import type { DatabaseClient } from '@repo/db';
import type { TicketAnalysisQueue } from '../analysis/enqueue-ticket-analysis.js';
import type { CurrentUserResolver } from '../auth/identity.js';
import type { ApiEnv } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { createTicketCollectionRouter } from './ticket-collection-router.js';
import { createTicketConversationRouter } from './ticket-conversation-router.js';
import { createTicketDetailRouter } from './ticket-detail-router.js';
import { createTicketLifecycleRouter } from './ticket-lifecycle-router.js';

export type TicketsRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  analysisQueue: TicketAnalysisQueue | undefined;
  resolveCurrentUser: CurrentUserResolver;
};

/**
 * Composes the ticket-owned subrouters. Registered path segments stay relative
 * to the versioned API mount so the application owns the shared prefix.
 */
export function createTicketsRouter(options: TicketsRouterOptions) {
  // Every child configures the same hook; the aggregator keeps it too so any
  // route added directly here cannot silently fall back to the root default.
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });

  return router
    .route('/', createTicketCollectionRouter(options))
    .route('/', createTicketDetailRouter(options))
    .route('/', createTicketConversationRouter(options))
    .route('/', createTicketLifecycleRouter(options));
}
