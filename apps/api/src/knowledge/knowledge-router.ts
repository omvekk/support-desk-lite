import { OpenAPIHono } from '@hono/zod-openapi';
import type { DatabaseClient } from '@repo/db';
import type { CurrentUserResolver } from '../auth/identity.js';
import type { ApiEnv } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { createKnowledgeArticlesRouter } from './knowledge-articles-router.js';
import { createKnowledgeCategoriesRouter } from './knowledge-categories-router.js';

export type KnowledgeRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

export function createKnowledgeRouter(options: KnowledgeRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });

  return router
    .route('/knowledge', createKnowledgeCategoriesRouter(options))
    .route('/knowledge', createKnowledgeArticlesRouter(options));
}
