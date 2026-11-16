import { knowledgeCategoryNameSchema } from "@repo/contracts";
import { z } from "zod";

export const knowledgeCategoryFormSchema = z.object({
  name: knowledgeCategoryNameSchema,
});

export type KnowledgeCategoryFormValues = z.infer<
  typeof knowledgeCategoryFormSchema
>;
