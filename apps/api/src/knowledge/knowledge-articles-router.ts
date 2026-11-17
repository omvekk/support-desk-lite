import { subject } from '@casl/ability';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  knowledgeArticleArchiveRequestSchema,
  knowledgeArticleCreateRequestSchema,
  knowledgeArticleDetailQuerySchema,
  knowledgeArticleDetailSuccessResponseSchema,
  knowledgeArticleDraftUpdateRequestSchema,
  knowledgeArticleIdParamsSchema,
  knowledgeArticleIndexRetryRequestSchema,
  knowledgeArticleListQuerySchema,
  knowledgeArticleManagementListSuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
  knowledgeArticlePublishRequestSchema,
  knowledgeArticleRestoreRequestSchema,
  knowledgeArticleStaffListSuccessResponseSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import type { MiddlewareHandler } from 'hono';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { readOnlyBusinessWriteResponse } from '../http/business-write.js';
import { type ApiEnv, createdResponse, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { archiveKnowledgeArticle } from './archive-knowledge-article.js';
import { createKnowledgeArticle } from './create-knowledge-article.js';
import type { KnowledgeIndexQueue } from './enqueue-knowledge-index.js';
import { getKnowledgeArticle } from './get-knowledge-article.js';
import { isWorkingContentPublicationState } from './knowledge-article-list-filters.js';
import { listKnowledgeArticlesForAdmin } from './list-knowledge-articles-admin.js';
import { listKnowledgeArticlesForStaff } from './list-knowledge-articles-staff.js';
import { publishKnowledgeArticle } from './publish-knowledge-article.js';
import { restoreKnowledgeArticle } from './restore-knowledge-article.js';
import { retryKnowledgeIndex } from './retry-knowledge-index.js';
import { updateKnowledgeArticleDraft } from './update-knowledge-article-draft.js';

type KnowledgeArticlesRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
  knowledgeIndexQueue?: KnowledgeIndexQueue;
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
      'Admins select Published, Draft, or Archived; an explicit state decides both the matching fields and the row projection. Published uses current Published Content, while Draft and Archived use the retained saved working content. Without a state, requests keep the previous management/browse behavior. Agents always receive published reading items with optional keyword and category filters.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      query: knowledgeArticleListQuerySchema,
    },
    responses: {
      200: {
        content: {
          'application/json': {
            schema: knowledgeArticleManagementListSuccessResponseSchema.or(
              knowledgeArticleStaffListSuccessResponseSchema,
            ),
          },
        },
        description: 'Role-scoped article list.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The publication state or another query value is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description:
          'Only staff can list knowledge articles, and only Admins can request Draft or Archived management content.',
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

    const query = context.req.valid('query');
    if (currentUser.role === 'agent') {
      if (isWorkingContentPublicationState(query.publicationState)) {
        return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
      }
      const list = await listKnowledgeArticlesForStaff(options.database, query);
      return successResponse(context, list, knowledgeArticleStaffListSuccessResponseSchema);
    }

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
      'Admins read working drafts with published snapshots when present. Agents read published content only.',
    middleware: requireActiveUser(resolveCurrentUser),
    request: {
      params: knowledgeArticleIdParamsSchema,
      query: knowledgeArticleDetailQuerySchema,
    },
    responses: {
      200: {
        content: {
          'application/json': { schema: knowledgeArticleDetailSuccessResponseSchema },
        },
        description: 'Article payload for the caller scope.',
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
    const query = context.req.valid('query');
    const result = await getKnowledgeArticle(
      options.database,
      articleId,
      currentUser,
      query.presentation ? { presentation: query.presentation } : {},
    );
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge article was not found');
    }
    if (result.status === 'forbidden') {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }

    if (result.status === 'found_reading') {
      return successResponse(context, result.article, knowledgeArticleDetailSuccessResponseSchema);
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

  const publishRoute = createRoute({
    method: 'post',
    path: '/articles/{articleId}/publish',
    operationId: 'publishKnowledgeArticle',
    tags: ['Knowledge'],
    summary: 'Publish the saved working draft',
    description:
      'Copies the saved draft into published columns with a version check. Public releases enqueue asynchronous indexing after commit.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      params: knowledgeArticleIdParamsSchema,
      body: {
        content: { 'application/json': { schema: knowledgeArticlePublishRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: {
          'application/json': { schema: knowledgeArticleManagementSuccessResponseSchema },
        },
        description: 'The article was published.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can publish, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article was not found.',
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

  const publishApp = getApp.openapi(publishRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'KnowledgeArticle')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge articles require a database connection');

    const { articleId } = context.req.valid('param');
    const body = context.req.valid('json');
    const result = await publishKnowledgeArticle(
      options.database,
      articleId,
      body,
      options.knowledgeIndexQueue ? { knowledgeIndexQueue: options.knowledgeIndexQueue } : {},
    );
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge article was not found');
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

  const indexRetryRoute = createRoute({
    method: 'post',
    path: '/articles/{articleId}/index-submissions',
    operationId: 'retryKnowledgeArticleIndex',
    tags: ['Knowledge'],
    summary: 'Retry the current failed Public index submission',
    description:
      'Starts a fresh index submission for the current published Public release when the last index finally failed.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      params: knowledgeArticleIdParamsSchema,
      body: {
        content: { 'application/json': { schema: knowledgeArticleIndexRetryRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: {
          'application/json': { schema: knowledgeArticleManagementSuccessResponseSchema },
        },
        description: 'The index retry was accepted.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can retry indexing, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article was not found.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article changed elsewhere. Reload and try again.',
      },
      422: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Retry is not available for the current index state.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  const indexRetryApp = publishApp.openapi(indexRetryRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'KnowledgeArticle')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge articles require a database connection');

    const { articleId } = context.req.valid('param');
    const body = context.req.valid('json');
    const result = await retryKnowledgeIndex(
      options.database,
      articleId,
      body,
      options.knowledgeIndexQueue ? { knowledgeIndexQueue: options.knowledgeIndexQueue } : {},
    );
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge article was not found');
    }
    if (result.status === 'version_conflict') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'The article changed elsewhere. Reload and try again.',
      );
    }
    if (result.status === 'not_retryable') {
      return errorResponse(context, 422, 'UNPROCESSABLE_ENTITY', 'Index retry is not available.');
    }
    return successResponse(
      context,
      result.article,
      knowledgeArticleManagementSuccessResponseSchema,
    );
  });

  const archiveRoute = createRoute({
    method: 'post',
    path: '/articles/{articleId}/archive',
    operationId: 'archiveKnowledgeArticle',
    tags: ['Knowledge'],
    summary: 'Archive a knowledge article',
    description:
      'Immediately removes staff reading and RAG eligibility while retaining Admin inspection.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      params: knowledgeArticleIdParamsSchema,
      body: {
        content: { 'application/json': { schema: knowledgeArticleArchiveRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: {
          'application/json': { schema: knowledgeArticleManagementSuccessResponseSchema },
        },
        description: 'The article was archived.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can archive, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article was not found.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article changed elsewhere. Reload and try again.',
      },
      422: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article cannot be archived in its current state.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  const archiveApp = indexRetryApp.openapi(archiveRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'KnowledgeArticle')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge articles require a database connection');

    const { articleId } = context.req.valid('param');
    const body = context.req.valid('json');
    const result = await archiveKnowledgeArticle(options.database, articleId, body);
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge article was not found');
    }
    if (result.status === 'version_conflict') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'The article changed elsewhere. Reload and try again.',
      );
    }
    if (result.status === 'not_archivable') {
      return errorResponse(
        context,
        422,
        'UNPROCESSABLE_ENTITY',
        'The article cannot be archived in its current state.',
      );
    }
    return successResponse(
      context,
      result.article,
      knowledgeArticleManagementSuccessResponseSchema,
    );
  });

  const restoreRoute = createRoute({
    method: 'post',
    path: '/articles/{articleId}/restore',
    operationId: 'restoreKnowledgeArticle',
    tags: ['Knowledge'],
    summary: 'Restore an archived article as a working draft',
    description: 'Restores archived content to an Admin-only draft without publishing or indexing.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      params: knowledgeArticleIdParamsSchema,
      body: {
        content: { 'application/json': { schema: knowledgeArticleRestoreRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: {
          'application/json': { schema: knowledgeArticleManagementSuccessResponseSchema },
        },
        description: 'The article was restored as a draft.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can restore, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article was not found.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The article changed elsewhere. Reload and try again.',
      },
      422: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only archived articles can be restored.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  const restoreApp = archiveApp.openapi(restoreRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'KnowledgeArticle')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge articles require a database connection');

    const { articleId } = context.req.valid('param');
    const body = context.req.valid('json');
    const result = await restoreKnowledgeArticle(options.database, articleId, body);
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge article was not found');
    }
    if (result.status === 'version_conflict') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'The article changed elsewhere. Reload and try again.',
      );
    }
    if (result.status === 'not_restorable') {
      return errorResponse(
        context,
        422,
        'UNPROCESSABLE_ENTITY',
        'Only archived articles can be restored.',
      );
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

  return restoreApp.openapi(updateDraftRoute, async (context) => {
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
    if (result.status === 'archived_read_only') {
      return errorResponse(
        context,
        403,
        'FORBIDDEN',
        'Archived articles are read-only. Restore to a draft before editing.',
      );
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
