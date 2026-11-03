import { z } from 'zod';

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

export const workerEnvSchema = z.object({
  BUSINESS_READ_ONLY: z.literal('false'),
  DATABASE_URL: databaseUrlSchema,
  REDIS_URL: redisUrlSchema,
  DEEPSEEK_API_KEY: z.string().trim().min(1),
  DEEPSEEK_MODEL: z.string().trim().min(1).default('deepseek-flash'),
});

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
