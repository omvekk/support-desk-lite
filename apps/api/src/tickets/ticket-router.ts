import { OpenAPIHono } from '@hono/zod-openapi';
import type { DatabaseClient } from '@repo/db';
import type { TicketAnalysisQueue } from '../analysis/enqueue-ticket-analysis.js';
import type { CurrentUserResolver } from '../auth/identity.js';
import type { ApiEnv } from '../http/responses.js';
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
  const router = new OpenAPIHono<ApiEnv>();

  return router
    .route('/', createTicketCollectionRouter(options))
    .route('/', createTicketDetailRouter(options))
    .route('/', createTicketConversationRouter(options))
    .route('/', createTicketLifecycleRouter(options));
}
