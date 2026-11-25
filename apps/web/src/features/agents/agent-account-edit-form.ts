import type {
  AgentAccountPasswordResetRequest,
  AgentAccountUpdateRequest,
} from "@repo/contracts";
import { z } from "zod";

export const agentAccountEditFieldErrors = {
  emailInvalid: "emailInvalid",
  nameRequired: "nameRequired",
  nameTooLong: "nameTooLong",
} as const;

export const agentAccountEditFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, agentAccountEditFieldErrors.nameRequired)
    .max(40, agentAccountEditFieldErrors.nameTooLong),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, agentAccountEditFieldErrors.emailInvalid)
    .pipe(z.email({ error: agentAccountEditFieldErrors.emailInvalid })),
}) satisfies z.ZodType<AgentAccountUpdateRequest>;

export type AgentAccountEditFormValues = z.infer<
  typeof agentAccountEditFormSchema
>;

export const agentAccountPasswordResetFieldErrors = {
  passwordMismatch: "passwordMismatch",
  passwordTooLong: "passwordTooLong",
  passwordTooShort: "passwordTooShort",
} as const;

export const agentAccountPasswordResetFormSchema = z
  .object({
    password: z
      .string()
      .min(8, agentAccountPasswordResetFieldErrors.passwordTooShort)
      .max(128, agentAccountPasswordResetFieldErrors.passwordTooLong),
    confirmation: z.string(),
  })
  .refine((values) => values.password === values.confirmation, {
    path: ["confirmation"],
    message: agentAccountPasswordResetFieldErrors.passwordMismatch,
  }) satisfies z.ZodType<
  AgentAccountPasswordResetRequest & { confirmation: string }
>;

export type AgentAccountPasswordResetFormValues = z.infer<
  typeof agentAccountPasswordResetFormSchema
>;
