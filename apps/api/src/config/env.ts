import { z } from 'zod';
import { isApiKeyEncryptionKey } from '../providers/api-key-cipher.js';

const httpOrigin = z
  .string()
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        /^https?:\/\//.test(value) &&
        value === value.trim() &&
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        (value === url.origin || value === `${url.origin}/`) &&
        !url.search &&
        !url.hash
      );
    } catch {
      return false;
    }
  }, 'Expected HTTP(S) origin without credentials, path, query or fragment')
  .transform((value) => new URL(value).origin);

export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().trim().min(1).default('0.0.0.0'),
  WEB_ORIGIN: httpOrigin,
  BETTER_AUTH_URL: httpOrigin,
  BETTER_AUTH_SECRET: z.string().min(32),
  BUSINESS_READ_ONLY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  REDIS_URL: z
    .string()
    .url()
    .refine(
      (value) => {
        try {
          return ['redis:', 'rediss:'].includes(new URL(value).protocol);
        } catch {
          return false;
        }
      },
      {
        message: 'Expected redis:// or rediss:// URL',
      },
    )
    .optional(),
  DATABASE_URL: z.string().refine((value) => {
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
  }, 'Expected postgres:// or postgresql:// URL with host and database'),
  AI_PROVIDER_ENCRYPTION_KEY: z.preprocess(
    // Compose passes an empty string when the optional key is not configured.
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z
      .string()
      .refine(
        isApiKeyEncryptionKey,
        'Expected a base64-encoded 32-byte key generated with `openssl rand -base64 32`',
      )
      .optional(),
  ),
});

export function parseApiEnv(input: Record<string, string | undefined>) {
  const result = apiEnvSchema.safeParse(input);
  if (!result.success) {
    throw new Error(
      'Invalid API configuration: ' +
        result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
    );
  }
  return result.data;
}
export type ApiConfig = z.infer<typeof apiEnvSchema>;
