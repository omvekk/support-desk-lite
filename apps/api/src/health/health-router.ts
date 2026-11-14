import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  apiHealthQuerySchema,
  apiHealthResponseSchema,
  apiHealthSuccessResponseSchema,
} from '@repo/contracts';
import { type ApiEnv, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';

const healthRoute = createRoute({
  method: 'get',
  path: '/health',
  tags: ['Health'],
  operationId: 'checkApiHealth',
  summary: 'Check the business API version',
  description:
    'Returns the versioned API health status without accessing PostgreSQL. This is a business API probe; `/health` is the infrastructure probe.',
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

/** Owns the versioned business API health probe and its contract. */
export function createHealthRouter() {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });

  return router.openapi(healthRoute, (context) =>
    successResponse(
      context,
      apiHealthResponseSchema.parse({ status: 'ok', apiVersion: 'v1' }),
      apiHealthSuccessResponseSchema,
    ),
  );
}
