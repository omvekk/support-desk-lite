import { describe, expect, it } from 'vitest';
import { parseWorkerEnv } from './worker-env.js';

const valid = {
  BUSINESS_READ_ONLY: 'false',
  DATABASE_URL: 'postgresql://worker:worker@localhost:5432/support_desk',
  REDIS_URL: 'redis://localhost:6379/0',
  AI_PROVIDER_ENCRYPTION_KEY: Buffer.alloc(32, 5).toString('base64'),
  OPENDESIGN_API_KEY: 'server-only-test-key',
  OPENDESIGN_API_BASE_URL: 'https://amr-link.open-design.ai/v1',
  OPENDESIGN_MODEL: 'deepseek-v4.1-flash',
};

describe('Worker environment contract', () => {
  it('uses the configured OpenDesign endpoint and model ID without substituting defaults', () => {
    const config = parseWorkerEnv(valid);

    expect(config.OPENDESIGN_API_BASE_URL).toBe('https://amr-link.open-design.ai/v1');
    expect(config.OPENDESIGN_MODEL).toBe('deepseek-v4.1-flash');
  });

  it.each([
    'ftp://amr-link.open-design.ai/v1',
    'https://user:password@amr-link.open-design.ai/v1',
    'https://amr-link.open-design.ai/v1?token=secret',
    'https://amr-link.open-design.ai/v1#fragment',
    'not-a-url',
  ])(
    'rejects a Chat Completions Base URL outside the account configuration without echoing it',
    (baseURL) => {
      try {
        parseWorkerEnv({ ...valid, OPENDESIGN_API_BASE_URL: baseURL });
        throw new Error('expected rejection');
      } catch (error) {
        expect(String(error)).toContain('OPENDESIGN_API_BASE_URL');
        expect(String(error)).not.toContain(baseURL);
      }
    },
  );

  it.each([
    'AI_PROVIDER_ENCRYPTION_KEY',
    'OPENDESIGN_API_KEY',
    'OPENDESIGN_API_BASE_URL',
    'OPENDESIGN_MODEL',
  ] as const)('requires %s and does not echo configured secrets', (key) => {
    const input: Record<string, string | undefined> = { ...valid };
    delete input[key];

    try {
      parseWorkerEnv(input);
      throw new Error('expected rejection');
    } catch (error) {
      expect(String(error)).toContain(key);
      expect(String(error)).not.toContain(valid.OPENDESIGN_API_KEY);
    }
  });

  it('loads Embedding providers from the database instead of QWEN_EMBEDDING_*', () => {
    const config = parseWorkerEnv(valid);
    expect('QWEN_EMBEDDING_API_KEY' in config).toBe(false);
    expect(() =>
      parseWorkerEnv({
        ...valid,
        QWEN_EMBEDDING_API_KEY: 'obsolete-key',
        QWEN_EMBEDDING_MODEL: 'obsolete-model',
      }),
    ).not.toThrow();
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

  it('rejects a model ID outside the account-supported model without echoing it', () => {
    const model = 'not-the-configured-model';

    try {
      parseWorkerEnv({ ...valid, OPENDESIGN_MODEL: model });
      throw new Error('expected rejection');
    } catch (error) {
      expect(String(error)).toContain('OPENDESIGN_MODEL');
      expect(String(error)).not.toContain(model);
    }
  });
});
