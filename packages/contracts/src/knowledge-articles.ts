import { z } from 'zod';
import { apiSuccessResponseSchema } from './schemas.js';

export const knowledgeArticleTitleSchema = z
  .string()
  .trim()
  .min(1, 'Article title is required')
  .max(120, 'Article title must be at most 120 characters');

export const knowledgeArticleBodySchema = z
  .string()
  .max(20_000, 'Article body must be at most 20000 characters');

export const knowledgeVisibilitySchema = z.enum(['public', 'internal']);

export const knowledgePublicationStateSchema = z.enum(['draft', 'published', 'archived']);

export const knowledgeArticleIdParamsSchema = z.object({
  articleId: z.uuid(),
});

export const knowledgeArticleManagementSchema = z.object({
  id: z.uuid(),
  publicationState: knowledgePublicationStateSchema,
  draft: z.object({
    title: z.string().min(1).max(120),
    body: z.string().max(20_000),
    categoryId: z.uuid(),
    visibility: knowledgeVisibilitySchema,
  }),
  editVersion: z.number().int().positive(),
  createdAt: z.iso.datetime({ offset: false }),
  updatedAt: z.iso.datetime({ offset: false }),
});

export const knowledgeArticleManagementListSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      publicationState: knowledgePublicationStateSchema,
      title: z.string().min(1).max(120),
      categoryId: z.uuid(),
      visibility: knowledgeVisibilitySchema,
      editVersion: z.number().int().positive(),
      updatedAt: z.iso.datetime({ offset: false }),
    }),
  ),
});

export const knowledgeArticleListQuerySchema = z.object({
  publicationState: knowledgePublicationStateSchema.optional(),
});

export const knowledgeArticleCreateRequestSchema = z.object({
  title: knowledgeArticleTitleSchema,
  body: knowledgeArticleBodySchema,
  categoryId: z.uuid(),
  visibility: knowledgeVisibilitySchema,
});

export const knowledgeArticleDraftUpdateRequestSchema = z.object({
  title: knowledgeArticleTitleSchema,
  body: knowledgeArticleBodySchema,
  categoryId: z.uuid(),
  visibility: knowledgeVisibilitySchema,
  expectedEditVersion: z.number().int().positive(),
});

export const knowledgeArticleManagementSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeArticleManagementSchema,
);

export const knowledgeArticleManagementListSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeArticleManagementListSchema,
);

export type KnowledgeArticleManagement = z.infer<typeof knowledgeArticleManagementSchema>;
export type KnowledgeArticleManagementList = z.infer<typeof knowledgeArticleManagementListSchema>;
export type KnowledgeArticleCreateRequest = z.infer<typeof knowledgeArticleCreateRequestSchema>;
export type KnowledgeArticleDraftUpdateRequest = z.infer<
  typeof knowledgeArticleDraftUpdateRequestSchema
>;
export type KnowledgeArticleListQuery = z.infer<typeof knowledgeArticleListQuerySchema>;
export type KnowledgeArticleIdParams = z.infer<typeof knowledgeArticleIdParamsSchema>;
