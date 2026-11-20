import { z } from 'zod';
import { isApiKeyEncryptionKey } from '../providers/api-key-cipher.js';

const databaseUrlSchema = z.string().refine((value) => {
  try {
    const url = new URL(value);
    return (
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
      !!url.hostname &&
      url.pathname.length > 1
    );
  } catch {
    return false;
  }
}, 'Expected postgres:// or postgresql:// URL with host and database');

const redisUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      return ['redis:', 'rediss:'].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, 'Expected redis:// or rediss:// URL');

export const opendesignApiBaseURL = 'https://amr-link.open-design.ai/v1';
export const opendesignModelId = 'deepseek-v4.1-flash';

const opendesignBaseUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        value === opendesignApiBaseURL &&
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash
      );
    } catch {
      return false;
    }
  }, 'Must match the configured OpenDesign Cloud Chat Completions Base URL');

const opendesignModelSchema = z
  .string()
  .trim()
  .refine((value) => value === opendesignModelId, 'Must match the configured OpenDesign model ID');

export const opendesignEndpointEnvSchema = z.object({
  OPENDESIGN_API_BASE_URL: opendesignBaseUrlSchema,
  OPENDESIGN_MODEL: opendesignModelSchema,
});

export const opendesignProviderEnvSchema = z
  .object({ OPENDESIGN_API_KEY: z.string().trim().min(1) })
  .extend(opendesignEndpointEnvSchema.shape);

const qwenEmbeddingBaseUrlSchema = z
  .string()
  .trim()
  .url()
  .default('https://dashscope.aliyuncs.com/compatible-mode/v1');

const qwenEmbeddingModelSchema = z.string().trim().min(1).default('qwen3.7-text-embedding');

export const qwenEmbeddingEndpointEnvSchema = z.object({
  QWEN_EMBEDDING_BASE_URL: qwenEmbeddingBaseUrlSchema,
  QWEN_EMBEDDING_MODEL: qwenEmbeddingModelSchema,
});

export const qwenEmbeddingProviderEnvSchema = z
  .object({ QWEN_EMBEDDING_API_KEY: z.string().trim().min(1) })
  .extend(qwenEmbeddingEndpointEnvSchema.shape);

export const workerEnvSchema = z
  .object({
    BUSINESS_READ_ONLY: z.literal('false'),
    DATABASE_URL: databaseUrlSchema,
    REDIS_URL: redisUrlSchema,
    AI_PROVIDER_ENCRYPTION_KEY: z
      .string()
      .refine(
        isApiKeyEncryptionKey,
        'Expected a base64-encoded 32-byte key generated with `openssl rand -base64 32`',
      ),
    QWEN_EMBEDDING_API_KEY: z.string().trim().min(1),
    QWEN_EMBEDDING_BASE_URL: qwenEmbeddingBaseUrlSchema,
    QWEN_EMBEDDING_MODEL: qwenEmbeddingModelSchema,
  })
  .extend(opendesignProviderEnvSchema.shape);

export function parseWorkerEnv(input: Record<string, string | undefined>) {
  const result = workerEnvSchema.safeParse(input);
  if (!result.success) {
    throw new Error(
      'Invalid Worker configuration: ' +
        result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
    );
  }
  return result.data;
}
