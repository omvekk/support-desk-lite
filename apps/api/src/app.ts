import {
  apiHealthQuerySchema,
  apiHealthResponseSchema,
  apiHealthSuccessResponseSchema,
} from '@repo/contracts';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { AuthHandler } from './auth/index.js';
import {
  type ApiEnv,
  apiErrorBoundaryMiddleware,
  handleApiError,
  notFoundResponse,
  requestIdMiddleware,
  successResponse,
} from './http/responses.js';
import { apiValidator } from './http/validation.js';

export function createApp(webOrigin: string, authHandler: AuthHandler) {
  return new Hono<ApiEnv>()
    .use('*', requestIdMiddleware)
    .use(
      '/api/*',
      cors({
        origin: webOrigin,
        allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowHeaders: ['Content-Type'],
        exposeHeaders: ['X-Request-Id'],
        credentials: true,
      }),
    )
    .use('/api/*', apiErrorBoundaryMiddleware)
    .onError(handleApiError)
    .notFound(notFoundResponse)
    .all('/api/auth/*', (context) => authHandler(context.req.raw))
    .get('/health', (context) => context.json({ status: 'ok' as const }))
    .get('/api/v1/health', apiValidator('query', apiHealthQuerySchema), (context) =>
      successResponse(
        context,
        apiHealthResponseSchema.parse({ status: 'ok', apiVersion: 'v1' }),
        apiHealthSuccessResponseSchema,
      ),
    );
}

export type ApiApp = ReturnType<typeof createApp>;
