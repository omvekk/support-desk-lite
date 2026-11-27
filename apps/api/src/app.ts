import { OpenAPIHono } from '@hono/zod-openapi';
import type { DatabaseClient } from '@repo/db';
import { Scalar } from '@scalar/hono-api-reference';
import { cors } from 'hono/cors';
import { createAgentRouter } from './agents/agent-router.js';
import { createTicketAnalysisRouter } from './analysis/analysis-router.js';
import type { TicketAnalysisQueue } from './analysis/enqueue-ticket-analysis.js';
import { createBetterAuthEntrypoint } from './auth/better-auth-entrypoint.js';
import { createCurrentUserRouter } from './auth/current-user-router.js';
import type { CurrentUserResolver } from './auth/identity.js';
import type { AuthHandler, AuthInstance } from './auth/index.js';
import { createHealthRouter } from './health/health-router.js';
import { infrastructureHealthHandler } from './health/infrastructure-health.js';
import {
  type ApiEnv,
  apiErrorBoundaryMiddleware,
  handleApiError,
  notFoundResponse,
  requestIdMiddleware,
  trackJsonParseFailuresMiddleware,
} from './http/responses.js';
import { apiValidationHook } from './http/validation.js';
import type { KnowledgeIndexQueue } from './knowledge/enqueue-knowledge-index.js';
import { createKnowledgeRouter } from './knowledge/knowledge-router.js';
import { createSupportOverviewRouter } from './overview/overview-router.js';
import type { ApiKeyCipher } from './providers/api-key-cipher.js';
import { createProvidersRouter } from './providers/provider-router.js';
import { createTicketsRouter } from './tickets/ticket-router.js';

type CreateAppOptions = {
  auth?: AuthInstance;
  database?: DatabaseClient['db'];
  businessWritesAllowed?: boolean;
  analysisQueue?: TicketAnalysisQueue;
  knowledgeIndexQueue?: KnowledgeIndexQueue;
  apiKeyCipher?: ApiKeyCipher;
};

const apiMountPath = '/api/v1';

/**
 * Assembles the API: application-wide middleware, error handling, external
 * protocol entrypoints, business subrouter composition, and the OpenAPI
 * document plus interactive reference. Business contracts and handlers live
 * with their owning modules.
 */
export function createApp(
  webOrigin: string,
  authHandler: AuthHandler,
  resolveCurrentUser: CurrentUserResolver = async () => null,
  options: CreateAppOptions = {},
) {
  const app = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const businessWritesAllowed = options.businessWritesAllowed ?? true;
  const routerOptions = {
    ...(options.auth ? { auth: options.auth } : {}),
    ...(options.database ? { database: options.database } : {}),
    businessWritesAllowed,
    analysisQueue: options.analysisQueue,
    ...(options.knowledgeIndexQueue ? { knowledgeIndexQueue: options.knowledgeIndexQueue } : {}),
    ...(options.apiKeyCipher ? { apiKeyCipher: options.apiKeyCipher } : {}),
    resolveCurrentUser,
  };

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
  app.use('/api/v1/*', trackJsonParseFailuresMiddleware);
  app.onError(handleApiError);
  app.notFound(notFoundResponse);
  app.all('/api/auth/*', createBetterAuthEntrypoint(authHandler));
  app.get('/health', infrastructureHealthHandler);

  const composed = app
    .route(apiMountPath, createHealthRouter())
    .route(apiMountPath, createCurrentUserRouter(routerOptions))
    .route(apiMountPath, createSupportOverviewRouter(routerOptions))
    .route(apiMountPath, createAgentRouter(routerOptions))
    .route(apiMountPath, createTicketsRouter(routerOptions))
    .route(apiMountPath, createKnowledgeRouter(routerOptions))
    .route(apiMountPath, createTicketAnalysisRouter(routerOptions))
    .route(apiMountPath, createProvidersRouter(routerOptions));

  composed.doc('/api/v1/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'Support Desk Lite API',
      version: 'v1',
      description: [
        'Interactive reference for the Hono business API under `/api/v1`. Business JSON responses use the shared `{ success, data | error, meta }` envelope. HTTP status codes keep their meaning; errors include a stable code and `meta.requestId`, which matches the `X-Request-Id` response header. Validation errors can include normalized issues with the request source and field path. Each operation lists its declared responses; global error handling does not automatically populate every OpenAPI response or Hono RPC error union.',
        'Authentication uses the existing Better Auth browser session cookie. Sign in through the Web application at the configured `WEB_ORIGIN`, then open `/reference` on the browser-facing API origin configured as `NEXT_PUBLIC_API_URL`. The browser sends the session cookie automatically for same-origin Scalar requests. `API_INTERNAL_URL` is server-only. Better Auth sign-in, session, and sign-out endpoints keep their own protocol and are not business OpenAPI operations; this API does not use bearer tokens.',
        'This reference does not grant permissions or expose broader DTOs. The API rechecks the active session, role, ticket scope, and lifecycle state for every operation. With `BUSINESS_READ_ONLY=true`, authorized reads remain available and every business write returns HTTP 403 with `READ_ONLY_MODE`; ticket creation, analysis resubmission, queueing, and AI execution stay disabled. With writes enabled, role and resource rules still apply.',
      ].join('\n\n'),
    },
    tags: [
      { name: 'Health', description: 'Versioned API health; does not access PostgreSQL.' },
      {
        name: 'Identity',
        description: 'Identity and write capability resolved by the API from the active session.',
      },
      {
        name: 'Tickets',
        description:
          'Role-scoped ticket retrieval, creation, assignment, and manually confirmed fields.',
      },
      {
        name: 'Agent Management',
        description:
          'Full-business Admin management of Agent accounts, including identity, credentials, disablement, and non-Closed ticket handoff.',
      },
      {
        name: 'Conversations',
        description:
          'Public messages and staff-only Internal Notes with server-enforced visibility.',
      },
      {
        name: 'Lifecycle',
        description:
          'Authorized ticket state transitions. Resolved and Closed have different meanings.',
      },
      {
        name: 'Analysis',
        description:
          'Authorized retry of a finally failed analysis through the normal Worker queue.',
      },
      {
        name: 'Knowledge',
        description:
          'Staff knowledge categories and later article management. Customers have no knowledge API.',
      },
      {
        name: 'AI Providers',
        description:
          'Admin-only AI Analysis and Vector Processing provider configurations with independent explicit defaults. API keys are write-only and never returned. The current default is read-only until another configuration of the same type is selected.',
      },
    ],
  });

  return composed.get(
    '/reference',
    Scalar({
      url: '/api/v1/openapi.json',
      pageTitle: 'Support Desk Lite API reference',
      defaultOpenFirstTag: true,
    }),
  );
}

export type ApiApp = ReturnType<typeof createApp>;
