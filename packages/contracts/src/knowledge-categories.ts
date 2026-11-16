import { z } from 'zod';
import { apiSuccessResponseSchema } from './schemas.js';

export const knowledgeCategoryNameSchema = z
  .string()
  .trim()
  .min(1, 'Category name is required')
  .max(40, 'Category name must be at most 40 characters');

export const knowledgeCategorySchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(40),
  referenceCount: z.number().int().nonnegative(),
  createdAt: z.iso.datetime({ offset: false }),
  updatedAt: z.iso.datetime({ offset: false }),
});

export const knowledgeCategoryListSchema = z.object({
  items: z.array(knowledgeCategorySchema),
});

export const knowledgeCategoryCreateRequestSchema = z.object({
  name: knowledgeCategoryNameSchema,
});

export const knowledgeCategoryUpdateRequestSchema = z.object({
  name: knowledgeCategoryNameSchema,
});

export const knowledgeCategoryIdParamsSchema = z.object({
  categoryId: z.uuid(),
});

export const knowledgeCategoryListSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeCategoryListSchema,
);

export const knowledgeCategorySuccessResponseSchema =
  apiSuccessResponseSchema(knowledgeCategorySchema);

export const knowledgeCategoryDeleteDataSchema = z.object({
  id: z.uuid(),
});

export const knowledgeCategoryDeleteSuccessResponseSchema = apiSuccessResponseSchema(
  knowledgeCategoryDeleteDataSchema,
);

export type KnowledgeCategory = z.infer<typeof knowledgeCategorySchema>;
export type KnowledgeCategoryList = z.infer<typeof knowledgeCategoryListSchema>;
export type KnowledgeCategoryCreateRequest = z.infer<typeof knowledgeCategoryCreateRequestSchema>;
export type KnowledgeCategoryUpdateRequest = z.infer<typeof knowledgeCategoryUpdateRequestSchema>;
export type KnowledgeCategoryIdParams = z.infer<typeof knowledgeCategoryIdParamsSchema>;
