import { createDbClient } from '@repo/db';
import { apiEnv } from '../env.js';
import { seedDemoData } from './seed.js';

const database = createDbClient(apiEnv.DATABASE_URL);

try {
  await seedDemoData(database.db, apiEnv.BETTER_AUTH_SECRET);
  console.log('Fictional demo accounts and ticket fixtures seeded.');
} finally {
  await database.pool.end();
}
