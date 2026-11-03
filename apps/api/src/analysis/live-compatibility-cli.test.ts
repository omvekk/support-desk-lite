import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function runCompatibilityCli(args: string[], environment: NodeJS.ProcessEnv) {
  return spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      resolve(process.cwd(), 'src/analysis/verify-deepseek-compatibility.ts'),
      ...args,
    ],
    { cwd: process.cwd(), env: environment, encoding: 'utf8' },
  );
}

const isolatedEnvironment = (overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv => ({
  PATH: process.env.PATH,
  NODE_ENV: 'production',
  ...overrides,
});

describe('live DeepSeek compatibility CLI', () => {
  it('requires explicit live opt-in and never prints a configured API key', () => {
    const sentinel = 'secret-test-value-must-not-be-printed';
    const result = runCompatibilityCli(
      [],
      isolatedEnvironment({
        DEEPSEEK_API_KEY: sentinel,
      }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('--live');
    expect(output).not.toContain(sentinel);
  });

  it('fails before a provider request when live opt-in has no server-side key', () => {
    const result = runCompatibilityCli(
      ['--live'],
      isolatedEnvironment({
        BUSINESS_READ_ONLY: 'false',
        DEEPSEEK_API_KEY: '',
        DEEPSEEK_MODEL: 'deepseek-flash',
      }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('DEEPSEEK_API_KEY');
  });

  it('refuses live calls while business writes are in read-only mode', () => {
    const sentinel = 'secret-test-value-must-not-be-printed';
    const result = runCompatibilityCli(
      ['--live'],
      isolatedEnvironment({ DEEPSEEK_API_KEY: sentinel, BUSINESS_READ_ONLY: 'true' }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('BUSINESS_READ_ONLY=false');
    expect(output).not.toContain(sentinel);
  });

  it('refuses a model other than the specified initial DeepSeek model', () => {
    const sentinel = 'secret-test-value-must-not-be-printed';
    const result = runCompatibilityCli(
      ['--live'],
      isolatedEnvironment({
        BUSINESS_READ_ONLY: 'false',
        DEEPSEEK_API_KEY: sentinel,
        DEEPSEEK_MODEL: 'other-model',
      }),
    );
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('deepseek-flash');
    expect(output).not.toContain(sentinel);
  });
});
