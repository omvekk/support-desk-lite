import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  knowledgeCategoryCreateRequestSchema,
  knowledgeCategoryDeleteSuccessResponseSchema,
  knowledgeCategoryIdParamsSchema,
  knowledgeCategoryListSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
  knowledgeCategoryUpdateRequestSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import type { MiddlewareHandler } from 'hono';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { readOnlyBusinessWriteResponse } from '../http/business-write.js';
import { type ApiEnv, createdResponse, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import { createKnowledgeCategory } from './create-knowledge-category.js';
import { deleteKnowledgeCategory } from './delete-knowledge-category.js';
import { listKnowledgeCategories } from './list-knowledge-categories.js';
import { updateKnowledgeCategory } from './update-knowledge-category.js';

type KnowledgeCategoriesRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
};

export function createKnowledgeCategoriesRouter(options: KnowledgeCategoriesRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { resolveCurrentUser } = options;

  const requireWritableBusinessMode: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const restriction = readOnlyBusinessWriteResponse(context, options.businessWritesAllowed);
    if (restriction) return restriction;
    await next();
  };

  const listRoute = createRoute({
    method: 'get',
    path: '/categories',
    operationId: 'listKnowledgeCategories',
    tags: ['Knowledge'],
    summary: 'List knowledge categories for staff navigation',
    description:
      'Returns single-level knowledge categories with honest article reference counts. Active Agents and Admins may read categories; Customers have no knowledge surface.',
    middleware: requireActiveUser(resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: knowledgeCategoryListSuccessResponseSchema } },
        description: 'Authorized staff category list ordered by creation time.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Agents and Admins can read knowledge categories.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const listApp = router.openapi(listRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('read', 'KnowledgeCategory')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge categories require a database connection');

    const list = await listKnowledgeCategories(options.database, currentUser);
    return successResponse(context, list, knowledgeCategoryListSuccessResponseSchema);
  });

  const createRouteDef = createRoute({
    method: 'post',
    path: '/categories',
    operationId: 'createKnowledgeCategory',
    tags: ['Knowledge'],
    summary: 'Create a knowledge category',
    description: 'Admins create a single-level article category with a unique display name.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      body: {
        content: { 'application/json': { schema: knowledgeCategoryCreateRequestSchema } },
        required: true,
      },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: knowledgeCategorySuccessResponseSchema } },
        description: 'The category was created.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The category name is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can manage categories, or business writes are disabled.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Another category already uses this name.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const createApp = listApp.openapi(createRouteDef, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('create', 'KnowledgeCategory')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge categories require a database connection');

    const body = context.req.valid('json');
    const result = await createKnowledgeCategory(options.database, body);
    if (result.status === 'name_conflict') {
      return errorResponse(context, 409, 'CONFLICT', 'A category with this name already exists');
    }
    return createdResponse(context, result.category, knowledgeCategorySuccessResponseSchema);
  });

  const updateRouteDef = createRoute({
    method: 'patch',
    path: '/categories/{categoryId}',
    operationId: 'updateKnowledgeCategory',
    tags: ['Knowledge'],
    summary: 'Rename a knowledge category',
    description:
      'Admins update the display label only. Article membership and indexing are unchanged.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      params: knowledgeCategoryIdParamsSchema,
      body: {
        content: { 'application/json': { schema: knowledgeCategoryUpdateRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: { 'application/json': { schema: knowledgeCategorySuccessResponseSchema } },
        description: 'The category label was updated.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The category name is invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can manage categories, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The category was not found.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Another category already uses this name.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });
  const updateApp = createApp.openapi(updateRouteDef, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'KnowledgeCategory')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge categories require a database connection');

    const { categoryId } = context.req.valid('param');
    const body = context.req.valid('json');
    const result = await updateKnowledgeCategory(options.database, categoryId, body);
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge category was not found');
    }
    if (result.status === 'name_conflict') {
      return errorResponse(context, 409, 'CONFLICT', 'A category with this name already exists');
    }
    return successResponse(context, result.category, knowledgeCategorySuccessResponseSchema);
  });

  const deleteRouteDef = createRoute({
    method: 'delete',
    path: '/categories/{categoryId}',
    operationId: 'deleteKnowledgeCategory',
    tags: ['Knowledge'],
    summary: 'Delete an unused knowledge category',
    description:
      'Admins may delete a category only when no saved working, published, or archived article references it.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: { params: knowledgeCategoryIdParamsSchema },
    responses: {
      200: {
        content: { 'application/json': { schema: knowledgeCategoryDeleteSuccessResponseSchema } },
        description: 'The unused category was deleted.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can manage categories, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The category was not found.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Articles still reference this category.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  return updateApp.openapi(deleteRouteDef, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('delete', 'KnowledgeCategory')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    if (!options.database) throw new Error('Knowledge categories require a database connection');

    const { categoryId } = context.req.valid('param');
    const result = await deleteKnowledgeCategory(options.database, categoryId);
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Knowledge category was not found');
    }
    if (result.status === 'referenced') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'Remove article assignments before deleting this category',
      );
    }
    return successResponse(
      context,
      { id: result.id },
      knowledgeCategoryDeleteSuccessResponseSchema,
    );
  });
}
