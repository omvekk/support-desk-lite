import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const embeddingKey = 'embedding-secret-must-not-leak';
const generationKey = 'generation-secret-must-not-leak';
const embeddingBase = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const generationBase = 'https://amr-link.open-design.ai/v1';

function runKnowledgeCli(args: string[], environment: NodeJS.ProcessEnv) {
  return spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      resolve(process.cwd(), 'src/knowledge/verify-knowledge-providers.ts'),
      ...args,
    ],
    { cwd: process.cwd(), env: environment, encoding: 'utf8' },
  );
}

const configuredEnvironment = (overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv => ({
  PATH: process.env.PATH,
  NODE_ENV: 'production',
  BUSINESS_READ_ONLY: 'false',
  QWEN_EMBEDDING_API_KEY: embeddingKey,
  QWEN_EMBEDDING_BASE_URL: embeddingBase,
  QWEN_EMBEDDING_MODEL: 'qwen3.7-text-embedding',
  OPENDESIGN_API_KEY: generationKey,
  OPENDESIGN_API_BASE_URL: generationBase,
  OPENDESIGN_MODEL: 'deepseek-v4.1-flash',
  ...overrides,
});

describe('knowledge provider validation CLI', () => {
  it('requires an explicit mode and never prints configured API keys', () => {
    const result = runKnowledgeCli([], configuredEnvironment());
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('--preflight');
    expect(output).toContain('--live');
    expect(output).not.toContain(embeddingKey);
    expect(output).not.toContain(generationKey);
  });

  it('validates configuration in preflight without provider requests or echoing secrets', () => {
    const result = runKnowledgeCli(['--preflight'], configuredEnvironment());
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).toBe(0);
    expect(output).toContain('No provider request was sent.');
    expect(output).toContain('QWEN_EMBEDDING_BASE_URL');
    expect(output).toContain('"retrievalMaxCosineDistance": 0.45');
    expect(output).not.toContain(embeddingKey);
    expect(output).not.toContain(generationKey);
    expect(output).not.toContain(embeddingBase);
    expect(output).not.toContain(generationBase);
  });

  it('preflights before embedding and generation keys are configured', () => {
    const result = runKnowledgeCli(
      ['--preflight'],
      configuredEnvironment({ QWEN_EMBEDDING_API_KEY: '', OPENDESIGN_API_KEY: '' }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).toBe(0);
    expect(output).toContain('"embeddingApiKeyConfigured": false');
    expect(output).toContain('"generationApiKeyConfigured": false');
    expect(output).toContain('No provider request was sent.');
  });

  it('refuses live validation without KNOWLEDGE_LIVE_VALIDATION=1', () => {
    const result = runKnowledgeCli(['--live'], configuredEnvironment());
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('KNOWLEDGE_LIVE_VALIDATION=1');
    expect(output).toContain('No provider request was sent.');
    expect(output).not.toContain(embeddingKey);
  });

  it('refuses live validation in read-only mode', () => {
    const result = runKnowledgeCli(
      ['--live'],
      configuredEnvironment({ BUSINESS_READ_ONLY: 'true', KNOWLEDGE_LIVE_VALIDATION: '1' }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('BUSINESS_READ_ONLY=false');
    expect(output).toContain('No provider request was sent.');
  });
});
