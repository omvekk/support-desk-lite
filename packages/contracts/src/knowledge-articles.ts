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

export const knowledgeArticleIndexFailureSchema = z.enum([
  'provider_unavailable',
  'invalid_response',
  'timed_out',
]);

export type KnowledgeArticleIndexFailure = z.infer<typeof knowledgeArticleIndexFailureSchema>;

export const knowledgeArticleIndexingSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('not_applicable') }),
  z.object({ status: z.literal('pending') }),
  z.object({ status: z.literal('processing') }),
  z.object({ status: z.literal('available') }),
  z
    .object({
      status: z.literal('failed'),
      failureReason: knowledgeArticleIndexFailureSchema,
    })
    .strict(),
]);

export const knowledgeArticleIdParamsSchema = z.object({
  articleId: z.uuid(),
});

export const knowledgeArticleDetailQuerySchema = z.object({
  presentation: z.enum(['management', 'reading']).optional(),
});

const knowledgeArticleListPageQuerySchema = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .transform((value) => Number(value ?? '1'))
  .pipe(z.number().int().positive());

const knowledgeArticleListPageSizeQuerySchema = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .transform((value) => Number(value ?? '10'))
  .pipe(z.number().int().min(1).max(50));

const knowledgeArticleListSearchQuerySchema = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((value) => value || undefined)
  .describe(
    'Case-insensitive literal substring match. Published state matches published title and body; Draft and Archived match the retained saved working title and body.',
  );

export const knowledgeArticleListPaginationSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().min(1).max(50),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export const knowledgeArticlePublishedSchema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().max(20_000),
  categoryId: z.uuid(),
  visibility: knowledgeVisibilitySchema,
  revision: z.number().int().positive(),
  publishedAt: z.iso.datetime({ offset: false }),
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
  published: knowledgeArticlePublishedSchema.nullable(),
  indexing: knowledgeArticleIndexingSchema,
  editVersion: z.number().int().positive(),
  createdAt: z.iso.datetime({ offset: false }),
  updatedAt: z.iso.datetime({ offset: false }),
});

export const knowledgeArticleReadingSchema = z.object({
  id: z.uuid(),
  publicationState: z.literal('published'),
  published: knowledgeArticlePublishedSchema,
  updatedAt: z.iso.datetime({ offset: false }),
});

export const knowledgeArticleDetailSchema = z.union([
  knowledgeArticleManagementSchema,
  knowledgeArticleReadingSchema,
]);

export const knowledgeArticleManagementListSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      publicationState: knowledgePublicationStateSchema,
      title: z.string().min(1).max(120),
      publishedTitle: z.string().min(1).max(120).nullable(),
      categoryId: z.uuid(),
      visibility: knowledgeVisibilitySchema,
      editVersion: z.number().int().positive(),
      updatedAt: z.iso.datetime({ offset: false }),
      excerpt: z.string().max(200),
    }),
  ),
  pagination: knowledgeArticleListPaginationSchema,
});

export const knowledgeArticleStaffListSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      title: z.string().min(1).max(120),
      categoryId: z.uuid(),
      visibility: knowledgeVisibilitySchema,
      publishedAt: z.iso.datetime({ offset: false }),
      updatedAt: z.iso.datetime({ offset: false }),
      excerpt: z.string().max(200),
    }),
  ),
  pagination: knowledgeArticleListPaginationSchema,
});

export const knowledgeArticleListQuerySchema = z.object({
  publicationState: knowledgePublicationStateSchema
    .describe(
      'Admin management state. Published matches and displays current Published Content; Draft and Archived use retained saved working content. Agents may only request published or omit the value.',
    )
    .optional(),
  categoryId: z.uuid().optional(),
  search: knowledgeArticleListSearchQuerySchema,
  page: knowledgeArticleListPageQuerySchema,
  pageSize: knowledgeArticleListPageSizeQuerySchema,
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

export const knowledgeArticlePublishRequestSchema = z.object({
  expectedEditVersion: z.number().int().positive(),
});

export const knowledgeArticleArchiveRequestSchema = z.object({
  expectedEditVersion: z.number().int().positive(),
});

export const knowledgeArticleRestoreRequestSchema = z.object({
  expectedEditVersion: z.number().int().positive(),
});

export const knowledgeArticleIndexRetryRequestSchema = z.object({
  expectedEditVersion: z.number().int().positive(),
});

export const knowledgeArticleManagementSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeArticleManagementSchema,
);

export const knowledgeArticleReadingSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeArticleReadingSchema,
);

export const knowledgeArticleDetailSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeArticleDetailSchema,
);

export const knowledgeArticleManagementListSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeArticleManagementListSchema,
);

export const knowledgeArticleStaffListSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeArticleStaffListSchema,
);

export type KnowledgePublicationState = z.infer<typeof knowledgePublicationStateSchema>;
export type KnowledgeArticlePublished = z.infer<typeof knowledgeArticlePublishedSchema>;
export type KnowledgeArticleManagement = z.infer<typeof knowledgeArticleManagementSchema>;
export type KnowledgeArticleReading = z.infer<typeof knowledgeArticleReadingSchema>;
export type KnowledgeArticleDetail = z.infer<typeof knowledgeArticleDetailSchema>;
export type KnowledgeArticleManagementList = z.infer<typeof knowledgeArticleManagementListSchema>;
export type KnowledgeArticleStaffList = z.infer<typeof knowledgeArticleStaffListSchema>;
export type KnowledgeArticleCreateRequest = z.infer<typeof knowledgeArticleCreateRequestSchema>;
export type KnowledgeArticleDraftUpdateRequest = z.infer<
  typeof knowledgeArticleDraftUpdateRequestSchema
>;
export type KnowledgeArticlePublishRequest = z.infer<typeof knowledgeArticlePublishRequestSchema>;
export type KnowledgeArticleArchiveRequest = z.infer<typeof knowledgeArticleArchiveRequestSchema>;
export type KnowledgeArticleRestoreRequest = z.infer<typeof knowledgeArticleRestoreRequestSchema>;
export type KnowledgeArticleIndexRetryRequest = z.infer<
  typeof knowledgeArticleIndexRetryRequestSchema
>;
export type KnowledgeArticleListQuery = z.infer<typeof knowledgeArticleListQuerySchema>;
export type KnowledgeArticleIdParams = z.infer<typeof knowledgeArticleIdParamsSchema>;
