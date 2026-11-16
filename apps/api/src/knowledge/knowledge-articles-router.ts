import { subject } from '@casl/ability';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  knowledgeArticleCreateRequestSchema,
  knowledgeArticleDraftUpdateRequestSchema,
  knowledgeArticleIdParamsSchema,
  knowledgeArticleListQuerySchema,
  knowledgeArticleManagementListSuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import type { MiddlewareHandler } from 'hono';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { readOnlyBusinessWriteResponse } from '../http/business-write.js';
import { type ApiEnv, createdResponse, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { createKnowledgeArticle } from './create-knowledge-article.js';
import { getKnowledgeArticle } from './get-knowledge-article.js';
import { listKnowledgeArticlesForAdmin } from './list-knowledge-articles-admin.js';
import { updateKnowledgeArticleDraft } from './update-knowledge-article-draft.js';

type KnowledgeArticlesRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

export function createKnowledgeArticlesRouter(options: KnowledgeArticlesRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { resolveCurrentUser } = options;

  const requireWritableBusinessMode: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const restriction = readOnlyBusinessWriteResponse(context, options.businessWritesAllowed);
    if (restriction) return restriction;
    await next();
  };

  const listRoute = createRoute({
    method: 'get',
    path: '/articles',
    operationId: 'listKnowledgeArticles',
    tags: ['Knowledge'],
    summary: 'List knowledge articles within the caller scope',
    description:
      'Admins receive working-draft management rows. Agents receive only published reading items; draft rows are hidden.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      query: knowledgeArticleListQuerySchema,
    },
    responses: {
      200: {
        content: {
          'application/json': { schema: knowledgeArticleManagementListSuccessResponseSchema },
        },
        description: 'Role-scoped article list.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only staff can list knowledge articles.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const listApp = router.openapi(listRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (currentUser.role === 'customer') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge articles require a database connection');

    if (currentUser.role === 'agent') {
      return successResponse(
        context,
        { items: [] },
        knowledgeArticleManagementListSuccessResponseSchema,
      );
    }

    const query = context.req.valid('query');
    const list = await listKnowledgeArticlesForAdmin(options.database, query);
    return successResponse(context, list, knowledgeArticleManagementListSuccessResponseSchema);
  });

  const createRouteDef = createRoute({
    method: 'post',
    path: '/articles',
    operationId: 'createKnowledgeArticle',
    tags: ['Knowledge'],
    summary: 'Create a knowledge article working draft',
    description: 'Admins save a new working draft without publishing or indexing.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      body: {
        content: { 'application/json': { schema: knowledgeArticleCreateRequestSchema } },
        required: true,
      },
    },
    responses: {
      201: {
        content: {
          'application/json': { schema: knowledgeArticleManagementSuccessResponseSchema },
        },
        description: 'The working draft was created.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Article fields are invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can create drafts, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The knowledge category was not found.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const createApp = listApp.openapi(createRouteDef, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('create', 'KnowledgeArticle')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge articles require a database connection');

    const body = context.req.valid('json');
    const result = await createKnowledgeArticle(options.database, body);
    if (result.status === 'category_not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge category was not found');
    }
    return createdResponse(
      context,
      result.article,
      knowledgeArticleManagementSuccessResponseSchema,
    );
  });

  const getRoute = createRoute({
    method: 'get',
    path: '/articles/{articleId}',
    operationId: 'getKnowledgeArticle',
    tags: ['Knowledge'],
    summary: 'Read a knowledge article within caller scope',
    description:
      'Admins read working drafts. Agents and Customers cannot read draft-only articles.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: { params: knowledgeArticleIdParamsSchema },
    responses: {
      200: {
        content: {
          'application/json': { schema: knowledgeArticleManagementSuccessResponseSchema },
        },
        description: 'Article management payload for Admin.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article is not readable with current permissions.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article was not found.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const getApp = createApp.openapi(getRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (currentUser.role === 'customer') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge articles require a database connection');

    const { articleId } = context.req.valid('param');
    const result = await getKnowledgeArticle(options.database, articleId, currentUser);
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge article was not found');
    }
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }

    const ability = defineBusinessAbility(currentUser);
    const articleSubject = subject('KnowledgeArticle', {
      id: result.article.id,
      publicationState: result.article.publicationState,
    });
    if (!ability.can('read', articleSubject)) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }

    return successResponse(
      context,
      result.article,
      knowledgeArticleManagementSuccessResponseSchema,
    );
  });

  const updateDraftRoute = createRoute({
    method: 'patch',
    path: '/articles/{articleId}/draft',
    operationId: 'updateKnowledgeArticleDraft',
    description: 'Conditional save using expectedEditVersion; stale saves return conflict.',
    tags: ['Knowledge'],
    summary: 'Save knowledge article working draft fields',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      params: knowledgeArticleIdParamsSchema,
      body: {
        content: { 'application/json': { schema: knowledgeArticleDraftUpdateRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: {
          'application/json': { schema: knowledgeArticleManagementSuccessResponseSchema },
        },
        description: 'The working draft was saved.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Article fields are invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can save drafts, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article or category was not found.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The saved draft changed elsewhere. Reload and try again.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  return getApp.openapi(updateDraftRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'KnowledgeArticle')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge articles require a database connection');

    const { articleId } = context.req.valid('param');
    const body = context.req.valid('json');
    const result = await updateKnowledgeArticleDraft(options.database, articleId, body);
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge article was not found');
    }
    if (result.status === 'category_not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge category was not found');
    }
    if (result.status === 'version_conflict') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'The article draft changed elsewhere. Reload and try again.',
      );
    }
    return successResponse(
      context,
      result.article,
      knowledgeArticleManagementSuccessResponseSchema,
    );
  });
}
