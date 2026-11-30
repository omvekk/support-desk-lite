import { parseApiEnv } from '../src/config/env.js';
import { assertIsolatedTestDatabaseUrl } from '../src/testing/isolated-test-env.js';

const apiEnv = parseApiEnv(process.env);
const testDatabaseUrl = assertIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const databaseUrl = new URL(testDatabaseUrl);
if (apiEnv.DATABASE_URL !== testDatabaseUrl || databaseUrl.search || databaseUrl.hash) {
  throw new Error(
    'The E2E API requires DATABASE_URL to match the isolated TEST_DATABASE_URL without connection options.',
  );
}
if (apiEnv.REDIS_URL !== 'redis://127.0.0.1:56379/0') {
  throw new Error(
    'The E2E API requires REDIS_URL to point to the isolated Redis instance at redis://127.0.0.1:56379/0.',
  );
}
if (apiEnv.HOST !== '127.0.0.1') {
  throw new Error('The E2E API requires HOST=127.0.0.1.');
}

const { startServer } = await import('../dist/start-server.js');
startServer(apiEnv, { rateLimit: { enabled: false } });
