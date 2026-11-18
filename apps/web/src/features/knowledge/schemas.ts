import {
  knowledgeArticleBodySchema,
  knowledgeArticleTitleSchema,
  knowledgeCategoryNameSchema,
  knowledgeVisibilitySchema,
} from "@repo/contracts";
import { z } from "zod";

export const knowledgeCategoryFormSchema = z.object({
  name: knowledgeCategoryNameSchema,
});

export type KnowledgeCategoryFormValues = z.infer<
  typeof knowledgeCategoryFormSchema
>;

export const knowledgeArticleEditorSchema = z.object({
  title: knowledgeArticleTitleSchema,
  body: knowledgeArticleBodySchema,
  categoryId: z.string().uuid(),
  visibility: knowledgeVisibilitySchema,
});

export type KnowledgeArticleEditorValues = z.infer<
  typeof knowledgeArticleEditorSchema
>;
