import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const encryptionKey = Buffer.alloc(32, 7).toString('base64');
const base = {
  ...process.env,
  NODE_ENV: 'production',
  BETTER_AUTH_URL: 'http://localhost:4410',
  BETTER_AUTH_SECRET: 'verify-env-server-secret-with-at-least-32-characters',
  REDIS_URL: 'redis://127.0.0.1:6379/0',
  AI_PROVIDER_ENCRYPTION_KEY: encryptionKey,
};
for (const key of ['WEB_ORIGIN', 'DATABASE_URL', 'NEXT_PUBLIC_API_URL', 'API_INTERNAL_URL'])
  delete base[key];
const children = [];
function run(command, args, env = {}, cwd = process.cwd()) {
  const child = spawn(command, args, {
    cwd,
    env: { ...base, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  child.output = '';
  child.stdout.on('data', (data) => {
    child.output += data;
  });
  child.stderr.on('data', (data) => {
    child.output += data;
  });
  return child;
}
async function rejected(child, variable) {
  for (let i = 0; i < 300 && child.exitCode === null; i++) await delay(100);
  assert.notEqual(child.exitCode, null, child.output);
  assert.notEqual(child.exitCode, 0, child.output);
  assert.match(child.output, new RegExp(variable));
  assert.doesNotMatch(child.output, /test-password/);
}
async function ready(child, url) {
  for (let i = 0; i < 300; i++) {
    assert.equal(child.exitCode, null, child.output);
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {}
    await delay(100);
  }
  throw new Error(child.output);
}
try {
  await rejected(run('node', ['apps/api/dist/server.js']), 'WEB_ORIGIN');
  await rejected(
    run('node', ['apps/api/dist/server.js'], { WEB_ORIGIN: 'https://test-password@host' }),
    'WEB_ORIGIN',
  );
  await rejected(
    run('corepack', ['pnpm', '--filter', '@repo/web', 'build'], { NEXT_PUBLIC_API_URL: '' }),
    'NEXT_PUBLIC_API_URL',
  );
  await rejected(
    run('node', ['apps/web/.next/standalone/apps/web/scripts/start-server.mjs'], {
      PORT: '3310',
      HOSTNAME: '127.0.0.1',
    }),
    'API_INTERNAL_URL',
  );
  const api = run('node', ['apps/api/dist/server.js'], {
    WEB_ORIGIN: 'http://localhost:3310',
    DATABASE_URL: 'postgresql://verify_env:test-password@127.0.0.1:5432/verify_env',
    PORT: '4410',
    HOST: '127.0.0.1',
  });
  await ready(api, 'http://127.0.0.1:4410/health');
  const readOnlyApi = run('node', ['apps/api/dist/server.js'], {
    WEB_ORIGIN: 'http://localhost:3310',
    DATABASE_URL: 'postgresql://verify_env:test-password@127.0.0.1:5432/verify_env',
    BUSINESS_READ_ONLY: 'true',
    AI_PROVIDER_ENCRYPTION_KEY: undefined,
    PORT: '4411',
    HOST: '127.0.0.1',
  });
  await ready(readOnlyApi, 'http://127.0.0.1:4411/health');
  const web = run('node', ['apps/web/.next/standalone/apps/web/scripts/start-server.mjs'], {
    PORT: '3310',
    HOSTNAME: '127.0.0.1',
    API_INTERNAL_URL: 'http://127.0.0.1:4410',
  });
  const page = await ready(web, 'http://127.0.0.1:3310/login');
  assert.match(await page.text(), /Sign in|登录/);
  for (const [query, status] of [
    ['', 200],
    ['?verbose=invalid', 400],
  ]) {
    const response = await fetch(`http://127.0.0.1:4410/api/v1/health${query}`, {
      headers: { Origin: 'http://localhost:3310' },
    });
    assert.equal(response.status, status);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:3310');
    const body = await response.json();
    assert.equal(response.headers.get('x-request-id'), body.meta.requestId);
    if (status === 400) {
      assert.equal(body.error.code, 'VALIDATION_ERROR');
      assert.ok(body.error.issues.length);
    }
  }
  console.log(
    'PASS: build rejection, API startup rejection, read-only API without encryption key, standalone startup rejection, server-rendered login, success/400, CORS and requestId',
  );
} finally {
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
}
