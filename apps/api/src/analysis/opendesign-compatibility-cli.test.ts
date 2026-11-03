import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const apiKey = 'secret-test-value-must-not-be-printed';
const baseURL = 'https://amr-link.open-design.ai/v1';
const model = 'deepseek-v4.1-flash';

function runCompatibilityCli(args: string[], environment: NodeJS.ProcessEnv) {
  return spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      resolve(process.cwd(), 'src/analysis/verify-opendesign-compatibility.ts'),
      ...args,
    ],
    { cwd: process.cwd(), env: environment, encoding: 'utf8' },
  );
}

const configuredEnvironment = (overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv => ({
  PATH: process.env.PATH,
  NODE_ENV: 'production',
  BUSINESS_READ_ONLY: 'false',
  OPENDESIGN_API_KEY: apiKey,
  OPENDESIGN_API_BASE_URL: baseURL,
  OPENDESIGN_MODEL: model,
  ...overrides,
});

describe('OpenDesign compatibility CLI', () => {
  it('requires an explicit mode and never prints a configured API key', () => {
    const result = runCompatibilityCli([], configuredEnvironment());
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('--preflight');
    expect(output).toContain('--live');
    expect(output).not.toContain(apiKey);
  });

  it('validates configured values in preflight without sending a provider request or echoing them', () => {
    const result = runCompatibilityCli(['--preflight'], configuredEnvironment());
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).toBe(0);
    expect(output).toContain('No provider request was sent.');
    expect(output).toContain('OPENDESIGN_API_BASE_URL');
    expect(output).not.toContain(apiKey);
    expect(output).not.toContain(baseURL);
    expect(output).not.toContain(model);
  });

  it('preflights the endpoint and model before a key is configured', () => {
    const result = runCompatibilityCli(
      ['--preflight'],
      configuredEnvironment({ OPENDESIGN_API_KEY: '' }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).toBe(0);
    expect(output).toContain('"apiKeyConfigured": false');
    expect(output).toContain('OPENDESIGN_API_KEY is not configured');
    expect(output).toContain('No provider request was sent.');
    expect(output).not.toContain(baseURL);
    expect(output).not.toContain(model);
  });

  it.each([
    ['OPENDESIGN_API_KEY', ''],
    ['OPENDESIGN_API_BASE_URL', ''],
    ['OPENDESIGN_MODEL', ''],
  ])('fails live validation before a provider request when %s is missing', (key, value) => {
    const result = runCompatibilityCli(['--live'], configuredEnvironment({ [key]: value }));
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain(key);
    expect(output).toContain('No provider request was sent.');
    expect(output).not.toContain(apiKey);
    expect(output).not.toContain(baseURL);
  });

  it('refuses live validation in public read-only mode without printing secrets', () => {
    const result = runCompatibilityCli(
      ['--live'],
      configuredEnvironment({ BUSINESS_READ_ONLY: 'true' }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('BUSINESS_READ_ONLY=false');
    expect(output).toContain('No provider request was sent.');
    expect(output).not.toContain(apiKey);
    expect(output).not.toContain(baseURL);
  });

  it('rejects an invalid endpoint before a provider request without echoing configuration', () => {
    const invalidBaseURL = 'https://user:secret@amr-link.open-design.ai/v1?token=hidden';
    const result = runCompatibilityCli(
      ['--preflight'],
      configuredEnvironment({ OPENDESIGN_API_BASE_URL: invalidBaseURL }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('OPENDESIGN_API_BASE_URL');
    expect(output).toContain('No provider request was sent.');
    expect(output).not.toContain(apiKey);
    expect(output).not.toContain(invalidBaseURL);
  });
});
