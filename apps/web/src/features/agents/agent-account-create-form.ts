import type { AgentAccountCreateRequest } from "@repo/contracts";
import { z } from "zod";

export const agentAccountCreateFieldErrors = {
  emailInvalid: "emailInvalid",
  nameRequired: "nameRequired",
  nameTooLong: "nameTooLong",
  passwordTooLong: "passwordTooLong",
  passwordTooShort: "passwordTooShort",
} as const;

export const agentAccountCreateFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, agentAccountCreateFieldErrors.nameRequired)
    .max(40, agentAccountCreateFieldErrors.nameTooLong),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, agentAccountCreateFieldErrors.emailInvalid)
    .pipe(z.email({ error: agentAccountCreateFieldErrors.emailInvalid })),
  password: z
    .string()
    .min(8, agentAccountCreateFieldErrors.passwordTooShort)
    .max(128, agentAccountCreateFieldErrors.passwordTooLong),
}) satisfies z.ZodType<AgentAccountCreateRequest>;

export type AgentAccountCreateFormValues = z.infer<
  typeof agentAccountCreateFormSchema
>;
