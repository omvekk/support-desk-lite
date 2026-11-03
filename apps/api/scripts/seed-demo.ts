import { createDbClient } from '@repo/db';
import { seedDemoAccounts } from '../src/demo/seed.js';
import { apiEnv } from '../src/env.js';

const database = createDbClient(apiEnv.DATABASE_URL);

try {
  await seedDemoAccounts(database.db, apiEnv.BETTER_AUTH_SECRET);
  console.log('Demo identities seeded.');
} finally {
  await database.pool.end();
}
