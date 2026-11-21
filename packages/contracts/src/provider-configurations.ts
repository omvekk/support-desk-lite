import { z } from 'zod';
import { apiSuccessResponseSchema } from './schemas.js';

export const providerTypeSchema = z
  .enum(['analysis', 'embedding'])
  .describe('AI Assistant function that owns independent provider defaults.');

export const providerDisplayNameMaxLength = 80;
export const providerModelIdMaxLength = 200;
const providerBaseUrlMaxLength = 2048;

const providerDisplayNameSchema = z
  .string()
  .trim()
  .min(1, 'Display name is required')
  .max(
    providerDisplayNameMaxLength,
    `Display name must be at most ${providerDisplayNameMaxLength} characters`,
  );

const providerModelIdSchema = z
  .string()
  .trim()
  .min(1, 'Model ID is required')
  .max(providerModelIdMaxLength, `Model ID must be at most ${providerModelIdMaxLength} characters`);

const providerApiKeySchema = z
  .string()
  .trim()
  .min(1, 'API key is required')
  .max(4096, 'API key is too long');

/**
 * Validates the public shape of an OpenAI-compatible Base URL. Runtime
 * destination safety (localhost, private IP literals, DNS resolution) is a
 * server-only concern and stays in the API/Worker modules.
 */
export const providerBaseUrlSchema = z
  .string()
  .trim()
  .min(1, 'Base URL is required')
  .max(providerBaseUrlMaxLength, `Base URL must be at most ${providerBaseUrlMaxLength} characters`)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        Boolean(url.hostname)
      );
    } catch {
      return false;
    }
  }, 'Expected a HTTPS Base URL without credentials, query or fragment');

export const providerConfigurationSchema = z
  .object({
    id: z.uuid(),
    providerType: providerTypeSchema,
    displayName: z.string().min(1).max(providerDisplayNameMaxLength),
    baseUrl: z.string().min(1).max(providerBaseUrlMaxLength),
    modelId: z.string().min(1).max(providerModelIdMaxLength),
    requestDimensions: z.boolean(),
    isDefault: z.boolean(),
    createdAt: z.iso.datetime({ offset: false }),
    updatedAt: z.iso.datetime({ offset: false }),
  })
  .strict()
  .describe(
    'Provider metadata without API keys or ciphertext. The current default is reported through isDefault.',
  );

export const providerDefaultSchema = z
  .object({
    providerType: providerTypeSchema,
    providerConfigurationId: z.uuid(),
    updatedAt: z.iso.datetime({ offset: false }),
  })
  .strict()
  .describe('The configuration currently selected as default for one AI Assistant function.');

export const providerConfigurationListSchema = z
  .object({
    items: z.array(providerConfigurationSchema),
    defaults: z
      .object({
        analysis: providerDefaultSchema.nullable(),
        embedding: providerDefaultSchema.nullable(),
      })
      .strict(),
  })
  .strict();

export const providerConfigurationIdParamsSchema = z.object({
  providerConfigurationId: z.uuid(),
});

export const providerConfigurationCreateRequestSchema = z
  .object({
    providerType: providerTypeSchema,
    displayName: providerDisplayNameSchema,
    baseUrl: providerBaseUrlSchema,
    modelId: providerModelIdSchema,
    apiKey: providerApiKeySchema.describe('Write-only API key. It is never returned by the API.'),
    requestDimensions: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.providerType === 'analysis' && value.requestDimensions) {
      context.addIssue({
        code: 'custom',
        message: 'Only embedding configurations can request 1024 dimensions',
        path: ['requestDimensions'],
      });
    }
  });

export const providerConfigurationUpdateRequestSchema = z
  .object({
    displayName: providerDisplayNameSchema.optional(),
    baseUrl: providerBaseUrlSchema.optional(),
    modelId: providerModelIdSchema.optional(),
    apiKey: providerApiKeySchema
      .optional()
      .describe(
        'Optional replacement API key. Omit it to keep the stored key only when the normalized Base URL is unchanged; changing the Base URL requires a replacement key.',
      ),
    requestDimensions: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.displayName !== undefined ||
      value.baseUrl !== undefined ||
      value.modelId !== undefined ||
      value.apiKey !== undefined ||
      value.requestDimensions !== undefined,
    { message: 'At least one provider configuration field must be submitted' },
  );

export const embeddingRebuildStatusSchema = z
  .enum(['not_configured', 'empty', 'rebuilding', 'completed', 'completed_with_failures'])
  .describe(
    'Current rebuild coverage for the active Embedding activation. Empty means no affected articles; completed_with_failures means work stopped with failed articles.',
  );

/**
 * Aggregate rebuild state for the active Embedding activation. Per-article
 * status and retry stay in the Knowledge workflow; this summary only contains
 * counts and the pre-confirmation impact count.
 */
export const embeddingRebuildSummarySchema = z
  .object({
    activationId: z.uuid().nullable(),
    providerConfigurationId: z.uuid().nullable(),
    status: embeddingRebuildStatusSchema,
    totalArticles: z.number().int().min(0),
    completedArticles: z.number().int().min(0),
    failedArticles: z.number().int().min(0),
    superseded: z
      .boolean()
      .describe(
        'True when this activation was superseded before its activation response summary was read; counts then describe the captured activation instead of the live default.',
      ),
    eligibleArticleCount: z
      .number()
      .int()
      .min(0)
      .describe('Currently published Public articles that a new activation would rebuild.'),
    activatedAt: z.iso.datetime({ offset: false }).nullable(),
  })
  .strict()
  .describe('Aggregate state of the current Embedding vector rebuild.');

export const providerConfigurationActivationSchema = z
  .object({
    default: providerDefaultSchema,
    changed: z
      .boolean()
      .describe('False when the requested configuration was already the current default.'),
    previousProviderConfigurationId: z.uuid().nullable(),
    embeddingRebuild: embeddingRebuildSummarySchema
      .nullable()
      .describe('Present for Embedding activation; null for AI Analysis activation.'),
  })
  .strict();

export const providerConfigurationSuccessResponseSchema = apiSuccessResponseSchema(
  providerConfigurationSchema,
);

export const providerConfigurationListSuccessResponseSchema = apiSuccessResponseSchema(
  providerConfigurationListSchema,
);

export const providerConfigurationActivationSuccessResponseSchema = apiSuccessResponseSchema(
  providerConfigurationActivationSchema,
);

export const embeddingRebuildSummarySuccessResponseSchema = apiSuccessResponseSchema(
  embeddingRebuildSummarySchema,
);

export type ProviderType = z.infer<typeof providerTypeSchema>;
export type ProviderConfiguration = z.infer<typeof providerConfigurationSchema>;
export type ProviderDefault = z.infer<typeof providerDefaultSchema>;
export type ProviderConfigurationList = z.infer<typeof providerConfigurationListSchema>;
export type ProviderConfigurationIdParams = z.infer<typeof providerConfigurationIdParamsSchema>;
export type ProviderConfigurationCreateRequest = z.infer<
  typeof providerConfigurationCreateRequestSchema
>;
export type ProviderConfigurationUpdateRequest = z.infer<
  typeof providerConfigurationUpdateRequestSchema
>;
export type EmbeddingRebuildStatus = z.infer<typeof embeddingRebuildStatusSchema>;
export type EmbeddingRebuildSummary = z.infer<typeof embeddingRebuildSummarySchema>;
export type ProviderConfigurationActivation = z.infer<typeof providerConfigurationActivationSchema>;
export type ProviderConfigurationSuccessResponse = z.infer<
  typeof providerConfigurationSuccessResponseSchema
>;
export type ProviderConfigurationListSuccessResponse = z.infer<
  typeof providerConfigurationListSuccessResponseSchema
>;
export type ProviderConfigurationActivationSuccessResponse = z.infer<
  typeof providerConfigurationActivationSuccessResponseSchema
>;
export type EmbeddingRebuildSummarySuccessResponse = z.infer<
  typeof embeddingRebuildSummarySuccessResponseSchema
>;
