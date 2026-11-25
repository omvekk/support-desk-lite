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

export type AgentAccountStatusFilter = z.infer<typeof agentAccountStatusFilterSchema>;
export type AgentAccount = z.infer<typeof agentAccountSchema>;
export type AgentAccountList = z.infer<typeof agentAccountListSchema>;
export type AgentAccountListQuery = z.infer<typeof agentAccountListQuerySchema>;
export type AgentAccountCreateRequest = z.infer<typeof agentAccountCreateRequestSchema>;
