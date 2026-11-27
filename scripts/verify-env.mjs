import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const encryptionKey = Buffer.alloc(32, 7).toString('base64');
// Shared process configuration only. Server-only secrets are opt-in per child
// below so Web build/start/server-render subprocesses never inherit them.
const base = {
  ...process.env,
  NODE_ENV: 'production',
  BETTER_AUTH_URL: 'http://localhost:4410',
  BETTER_AUTH_SECRET: 'verify-env-server-secret-with-at-least-32-characters',
};
const serverSecrets = {
  REDIS_URL: 'redis://127.0.0.1:6379/0',
  AI_PROVIDER_ENCRYPTION_KEY: encryptionKey,
};
const serverSecretNames = ['DATABASE_URL', 'REDIS_URL', 'AI_PROVIDER_ENCRYPTION_KEY'];
for (const key of [
  'WEB_ORIGIN',
  'BUSINESS_READ_ONLY',
  'DATABASE_URL',
  'NEXT_PUBLIC_API_URL',
  'API_INTERNAL_URL',
  ...Object.keys(serverSecrets),
])
  delete base[key];
const children = [];
function assertNoServerSecrets(env, label) {
  for (const key of serverSecretNames) {
    assert.equal(env[key], undefined, `${label} must not receive ${key}`);
  }
}
function run(command, args, env = {}, cwd = process.cwd()) {
  const merged = { ...base, ...env };
  // Child process environment values are stringified; an explicit undefined
  // override must remove the variable rather than become "undefined".
  for (const key of Object.keys(env)) if (env[key] === undefined) delete merged[key];
  const child = spawn(command, args, {
    cwd,
    env: merged,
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
function runWeb(command, args, env = {}, cwd = process.cwd()) {
  assertNoServerSecrets({ ...base, ...env }, 'Web subprocess');
  return run(command, args, env, cwd);
}
function runApi(env = {}) {
  return run('node', ['apps/api/dist/server.js'], { ...serverSecrets, ...env });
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
  await rejected(runApi(), 'WEB_ORIGIN');
  await rejected(runApi({ WEB_ORIGIN: 'https://test-password@host' }), 'WEB_ORIGIN');
  await rejected(
    runWeb('corepack', ['pnpm', '--filter', '@repo/web', 'build'], { NEXT_PUBLIC_API_URL: '' }),
    'NEXT_PUBLIC_API_URL',
  );
  await rejected(
    runWeb('node', ['apps/web/.next/standalone/apps/web/scripts/start-server.mjs'], {
      PORT: '3310',
      HOSTNAME: '127.0.0.1',
    }),
    'API_INTERNAL_URL',
  );
  await rejected(
    runWeb('node', ['apps/web/.next/standalone/apps/web/scripts/start-server.mjs'], {
      PORT: '3312',
      HOSTNAME: '127.0.0.1',
      API_INTERNAL_URL: 'http://127.0.0.1:4410',
    }),
    'BUSINESS_READ_ONLY',
  );
  const api = runApi({
    WEB_ORIGIN: 'http://localhost:3310',
    DATABASE_URL: 'postgresql://verify_env:test-password@127.0.0.1:5432/verify_env',
    PORT: '4410',
    HOST: '127.0.0.1',
  });
  await ready(api, 'http://127.0.0.1:4410/health');
  const readOnlyApi = runApi({
    WEB_ORIGIN: 'http://localhost:3310',
    DATABASE_URL: 'postgresql://verify_env:test-password@127.0.0.1:5432/verify_env',
    BUSINESS_READ_ONLY: 'true',
    AI_PROVIDER_ENCRYPTION_KEY: undefined,
    PORT: '4411',
    HOST: '127.0.0.1',
  });
  await ready(readOnlyApi, 'http://127.0.0.1:4411/health');
  // Compose injects `${AI_PROVIDER_ENCRYPTION_KEY:-}`, so read-only startup must
  // also accept an explicitly empty key rather than only an absent one.
  const emptyKeyReadOnlyApi = runApi({
    WEB_ORIGIN: 'http://localhost:3310',
    DATABASE_URL: 'postgresql://verify_env:test-password@127.0.0.1:5432/verify_env',
    BUSINESS_READ_ONLY: 'true',
    AI_PROVIDER_ENCRYPTION_KEY: '',
    PORT: '4412',
    HOST: '127.0.0.1',
  });
  await ready(emptyKeyReadOnlyApi, 'http://127.0.0.1:4412/health');
  for (const [label, env, port] of [
    ['absent', undefined, '4413'],
    ['empty', '', '4414'],
  ]) {
    await rejected(
      runApi({
        WEB_ORIGIN: 'http://localhost:3310',
        DATABASE_URL: 'postgresql://verify_env:test-password@127.0.0.1:5432/verify_env',
        AI_PROVIDER_ENCRYPTION_KEY: env,
        PORT: port,
        HOST: '127.0.0.1',
      }),
      'AI_PROVIDER_ENCRYPTION_KEY',
    );
    console.log(`PASS: writable API rejects a ${label} encryption key`);
  }
  const web = runWeb('node', ['apps/web/.next/standalone/apps/web/scripts/start-server.mjs'], {
    PORT: '3310',
    HOSTNAME: '127.0.0.1',
    API_INTERNAL_URL: 'http://127.0.0.1:4410',
    BUSINESS_READ_ONLY: 'false',
  });
  const page = await ready(web, 'http://127.0.0.1:3310/login');
  assert.match(await page.text(), /Sign in|登录/);
  const readOnlyWeb = runWeb(
    'node',
    ['apps/web/.next/standalone/apps/web/scripts/start-server.mjs'],
    {
      PORT: '3311',
      HOSTNAME: '127.0.0.1',
      API_INTERNAL_URL: 'http://127.0.0.1:4411',
      BUSINESS_READ_ONLY: 'true',
    },
  );
  const readOnlyPage = await ready(readOnlyWeb, 'http://127.0.0.1:3311/login');
  assert.match(await readOnlyPage.text(), /Demo accounts|演示账号/);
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
    'PASS: build rejection, API startup rejection, read-only API with absent and empty encryption keys, writable API rejecting absent and empty keys, standalone startup rejections, full-business and read-only server-rendered login pages, success/400, CORS and requestId, Web receives no server secrets',
  );
} finally {
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
}
