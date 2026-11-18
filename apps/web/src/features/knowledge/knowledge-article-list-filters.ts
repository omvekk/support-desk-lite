import { knowledgePublicationStateSchema } from "@repo/contracts";
import { z } from "zod";

export const knowledgeArticleListFiltersSchema = z
  .object({
    publicationState: knowledgePublicationStateSchema,
    search: z.string().trim().max(200),
    categoryId: z.string().uuid().nullable(),
  })
  .strict();

export type KnowledgeArticleListFilters = z.infer<
  typeof knowledgeArticleListFiltersSchema
>;

export function emptyKnowledgeArticleListFilters(): KnowledgeArticleListFilters {
  return {
    publicationState: "published",
    search: "",
    categoryId: null,
  };
}
