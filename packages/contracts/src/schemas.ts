import { z } from 'zod';

export const apiHealthQuerySchema = z.object({
  verbose: z.enum(['true', 'false']).optional(),
});

export const apiHealthResponseSchema = z.object({
  status: z.literal('ok'),
  apiVersion: z.literal('v1'),
});

export const apiErrorCodeSchema = z.enum([
  'BAD_REQUEST',
  'CONFLICT',
  'FORBIDDEN',
  'INTERNAL_SERVER_ERROR',
  'INVALID_JSON',
  'METHOD_NOT_ALLOWED',
  'NOT_FOUND',
  'PAYLOAD_TOO_LARGE',
  'REQUEST_ERROR',
  'REQUEST_TIMEOUT',
  'TOO_MANY_REQUESTS',
  'UNAUTHORIZED',
  'UNPROCESSABLE_ENTITY',
  'UNSUPPORTED_MEDIA_TYPE',
  'VALIDATION_ERROR',
]);

export const apiResponseMetaSchema = z.object({
  requestId: z.string().min(1),
});

export const apiValidationIssueSchema = z.object({
  source: z.enum(['header', 'json', 'param', 'query']),
  path: z.array(z.union([z.string(), z.number()])),
  code: z.enum([
    'custom',
    'invalid_format',
    'invalid_type',
    'invalid_value',
    'too_big',
    'too_small',
  ]),
  message: z.string(),
});

export const apiErrorSchema = z.object({
  code: apiErrorCodeSchema,
  message: z.string(),
  issues: z.array(apiValidationIssueSchema).optional(),
});

export const apiErrorResponseSchema = z.object({
  success: z.literal(false),
  error: apiErrorSchema,
  meta: apiResponseMetaSchema,
});

export const apiSuccessResponseSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
    meta: apiResponseMetaSchema,
  });

export const apiHealthSuccessResponseSchema = apiSuccessResponseSchema(apiHealthResponseSchema);

export const userRoleSchema = z.enum(['customer', 'agent', 'admin']);
export const userStatusSchema = z.enum(['active', 'disabled']);

export const currentUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.email(),
  role: userRoleSchema,
  status: userStatusSchema,
});

export const currentUserSuccessResponseSchema = apiSuccessResponseSchema(currentUserSchema);

export type ApiHealthQuery = z.infer<typeof apiHealthQuerySchema>;
export type ApiHealthResponse = z.infer<typeof apiHealthResponseSchema>;
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;
export type ApiResponseMeta = z.infer<typeof apiResponseMetaSchema>;
export type ApiValidationIssue = z.infer<typeof apiValidationIssueSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
export type ApiSuccessResponse<T> = z.infer<
  ReturnType<typeof apiSuccessResponseSchema<z.ZodType<T>>>
>;
export type ApiHealthSuccessResponse = z.infer<typeof apiHealthSuccessResponseSchema>;
export type UserRole = z.infer<typeof userRoleSchema>;
export type UserStatus = z.infer<typeof userStatusSchema>;
export type CurrentUser = z.infer<typeof currentUserSchema>;
export type CurrentUserSuccessResponse = z.infer<typeof currentUserSuccessResponseSchema>;
