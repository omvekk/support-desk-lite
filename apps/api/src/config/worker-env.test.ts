import { describe, expect, it } from 'vitest';
import {
  opendesignApiBaseURL,
  opendesignEndpointEnvSchema,
  opendesignModelId,
  opendesignProviderEnvSchema,
  parseWorkerEnv,
} from './worker-env.js';

const valid = {
  BUSINESS_READ_ONLY: 'false',
  DATABASE_URL: 'postgresql://worker:worker@localhost:5432/support_desk',
  REDIS_URL: 'redis://localhost:6379/0',
  AI_PROVIDER_ENCRYPTION_KEY: Buffer.alloc(32, 5).toString('base64'),
  QWEN_EMBEDDING_API_KEY: 'server-only-embedding-key',
  QWEN_EMBEDDING_BASE_URL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  QWEN_EMBEDDING_MODEL: 'qwen3.7-text-embedding',
};

describe('Worker environment contract', () => {
  it('parses writable Worker infrastructure without OpenDesign runtime variables', () => {
    const config = parseWorkerEnv(valid);

    expect(config.DATABASE_URL).toBe(valid.DATABASE_URL);
    expect(config.REDIS_URL).toBe(valid.REDIS_URL);
    expect(config).not.toHaveProperty('OPENDESIGN_API_KEY');
    expect(config).not.toHaveProperty('OPENDESIGN_API_BASE_URL');
    expect(config).not.toHaveProperty('OPENDESIGN_MODEL');
  });

  it.each([
    'AI_PROVIDER_ENCRYPTION_KEY',
    'DATABASE_URL',
    'REDIS_URL',
    'QWEN_EMBEDDING_API_KEY',
  ] as const)('requires %s and does not echo configured secrets', (key) => {
    const input: Record<string, string | undefined> = { ...valid };
    delete input[key];

    try {
      parseWorkerEnv(input);
      throw new Error('expected rejection');
    } catch (error) {
      expect(String(error)).toContain(key);
      expect(String(error)).not.toContain(valid.AI_PROVIDER_ENCRYPTION_KEY);
      expect(String(error)).not.toContain(valid.QWEN_EMBEDDING_API_KEY);
    }
  });

  it('requires a valid base64 32-byte provider encryption key without echoing it', () => {
    const invalid = 'not-a-valid-encryption-key';

    try {
      parseWorkerEnv({ ...valid, AI_PROVIDER_ENCRYPTION_KEY: invalid });
      throw new Error('expected rejection');
    } catch (error) {
      expect(String(error)).toContain('AI_PROVIDER_ENCRYPTION_KEY');
      expect(String(error)).not.toContain(invalid);
    }
  });

  it('keeps the explicit OpenDesign developer verification schemas working', () => {
    const endpoint = opendesignEndpointEnvSchema.parse({
      OPENDESIGN_API_BASE_URL: opendesignApiBaseURL,
      OPENDESIGN_MODEL: opendesignModelId,
    });
    expect(endpoint.OPENDESIGN_API_BASE_URL).toBe('https://amr-link.open-design.ai/v1');
    expect(endpoint.OPENDESIGN_MODEL).toBe('deepseek-v4.1-flash');

    expect(
      opendesignProviderEnvSchema.parse({
        ...endpoint,
        OPENDESIGN_API_KEY: 'server-only-test-key',
      }).OPENDESIGN_API_KEY,
    ).toBe('server-only-test-key');
  });

  it.each([
    'ftp://amr-link.open-design.ai/v1',
    'https://user:password@amr-link.open-design.ai/v1',
    'https://amr-link.open-design.ai/v1?token=secret',
    'https://amr-link.open-design.ai/v1#fragment',
    'not-a-url',
  ])(
    'rejects a developer Chat Completions Base URL outside the account configuration without echoing it',
    (baseURL) => {
      try {
        opendesignEndpointEnvSchema.parse({
          OPENDESIGN_API_BASE_URL: baseURL,
          OPENDESIGN_MODEL: opendesignModelId,
        });
        throw new Error('expected rejection');
      } catch (error) {
        expect(String(error)).toContain('OPENDESIGN_API_BASE_URL');
        expect(String(error)).not.toContain(baseURL);
      }
    },
  );

  it('rejects a developer model ID outside the account-supported model without echoing it', () => {
    const model = 'not-the-configured-model';

    try {
      opendesignEndpointEnvSchema.parse({
        OPENDESIGN_API_BASE_URL: opendesignApiBaseURL,
        OPENDESIGN_MODEL: model,
      });
      throw new Error('expected rejection');
    } catch (error) {
      expect(String(error)).toContain('OPENDESIGN_MODEL');
      expect(String(error)).not.toContain(model);
    }
  });
});
