import { createDbClient } from '@repo/db';
import { z } from 'zod';
import { allDemoTicketIds } from '../src/demo/demo-fixture-ids.js';
import { assertIsolatedTestDatabaseUrl } from '../src/testing/isolated-test-env.js';

const databaseUrl = assertIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const { search, hash } = new URL(databaseUrl);
if (search || hash) {
  throw new Error('TEST_DATABASE_URL must not include connection options for E2E cleanup.');
}
const subjects = z
  .array(z.string().regex(/ \[e2e:[0-9a-f-]{36}\]$/))
  .min(1)
  .parse(process.argv.slice(2));
const database = createDbClient(databaseUrl);

try {
  await database.pool.query(
    'DELETE FROM ticket WHERE subject = ANY($1::text[]) AND NOT (id = ANY($2::uuid[]))',
    [subjects, allDemoTicketIds()],
  );
} finally {
  await database.pool.end();
}
