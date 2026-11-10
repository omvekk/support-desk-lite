import { allDemoTicketIds } from '../src/demo/demo-fixture-ids.js';
import { createDbClient } from '@repo/db';
import { assertIsolatedTestDatabaseUrl } from '../src/testing/isolated-test-env.js';

const databaseUrl = assertIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const database = createDbClient(databaseUrl);
const demoIds = allDemoTicketIds();

try {
  await database.pool.query('DELETE FROM ticket WHERE NOT (id = ANY($1::uuid[]))', [demoIds]);
} finally {
  await database.pool.end();
}
