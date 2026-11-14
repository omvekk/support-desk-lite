import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const apiRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const scriptPath = resolve(apiRoot, 'scripts/e2e-purge-demo-tickets.ts');

function runPurge(env: Record<string, string | undefined>) {
  return spawnSync('pnpm', ['exec', 'tsx', scriptPath], {
    cwd: apiRoot,
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
}

describe('e2e purge demo tickets isolation', () => {
  it('fails before connecting when TEST_DATABASE_URL is unset', () => {
    const result = runPurge({
      TEST_DATABASE_URL: undefined,
      DATABASE_URL: 'postgresql://app@localhost:5432/production',
    });
    expect(result.status).not.toBe(0);
    expect(`${result.stderr}${result.stdout}`).toMatch(/TEST_DATABASE_URL/);
  });

  it('fails before connecting when TEST_DATABASE_URL targets a non-test database', () => {
    const result = runPurge({
      TEST_DATABASE_URL: 'postgresql://app@localhost:5432/production',
      DATABASE_URL: undefined,
    });
    expect(result.status).not.toBe(0);
    expect(`${result.stderr}${result.stdout}`).toMatch(/127\.0\.0\.1:55432/);
  });
});
