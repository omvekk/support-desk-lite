import { z } from 'zod';
import { apiSuccessResponseSchema, userStatusSchema } from './schemas.js';

export const agentAccountStatusFilterSchema = z.enum(['all', 'active', 'disabled']);

export const agentAccountSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    email: z.email(),
    status: userStatusSchema,
  })
  .strict();

export const agentAccountListSchema = z.object({ items: z.array(agentAccountSchema) }).strict();

export const agentAccountListQuerySchema = z
  .object({
    search: z.string().trim().max(200).optional(),
    status: agentAccountStatusFilterSchema.default('all'),
  })
  .strict();

export const agentAccountListSuccessResponseSchema =
  apiSuccessResponseSchema(agentAccountListSchema);

export const agentAccountCreateRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    password: z.string().min(8).max(128),
  })
  .strict();

export const agentAccountCreateSuccessResponseSchema = apiSuccessResponseSchema(agentAccountSchema);

export const agentAccountIdParamsSchema = z
  .object({ agentId: z.string().trim().min(1).max(255) })
  .strict();

export const agentAccountUpdateRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()).optional(),
  })
  .strict()
  .refine((request) => request.name !== undefined || request.email !== undefined);

export const agentAccountUpdateSuccessResponseSchema = apiSuccessResponseSchema(agentAccountSchema);

export const agentAccountPasswordResetRequestSchema = z
  .object({ password: z.string().min(8).max(128) })
  .strict();

export const agentAccountPasswordResetSuccessResponseSchema =
  apiSuccessResponseSchema(agentAccountSchema);

export const agentAccountDisableSchema = z
  .object({
    id: z.string().min(1),
    status: z.literal('disabled'),
    releasedTicketCount: z.number().int().nonnegative(),
  })
  .strict();

export const agentAccountDisableSuccessResponseSchema =
  apiSuccessResponseSchema(agentAccountDisableSchema);

export const agentAccountEnableSchema = z
  .object({
    id: z.string().min(1),
    status: z.literal('active'),
  })
  .strict();

export const agentAccountEnableSuccessResponseSchema =
  apiSuccessResponseSchema(agentAccountEnableSchema);

export type AgentAccountStatusFilter = z.infer<typeof agentAccountStatusFilterSchema>;
export type AgentAccount = z.infer<typeof agentAccountSchema>;
export type AgentAccountList = z.infer<typeof agentAccountListSchema>;
export type AgentAccountListQuery = z.infer<typeof agentAccountListQuerySchema>;
export type AgentAccountCreateRequest = z.infer<typeof agentAccountCreateRequestSchema>;
export type AgentAccountUpdateRequest = z.infer<typeof agentAccountUpdateRequestSchema>;
export type AgentAccountPasswordResetRequest = z.infer<
  typeof agentAccountPasswordResetRequestSchema
>;
export type AgentAccountDisable = z.infer<typeof agentAccountDisableSchema>;
export type AgentAccountEnable = z.infer<typeof agentAccountEnableSchema>;
