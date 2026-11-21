import { createDbClient } from '@repo/db';
import { apiEnv } from '../env.js';
import { createKnowledgeIndexQueue } from '../knowledge/index-queue.js';
import { createApiKeyCipher, decodeApiKeyEncryptionKey } from '../providers/api-key-cipher.js';
import { seedDemoData } from './seed.js';

const database = createDbClient(apiEnv.DATABASE_URL);
const apiKeyCipher = apiEnv.AI_PROVIDER_ENCRYPTION_KEY
  ? createApiKeyCipher(decodeApiKeyEncryptionKey(apiEnv.AI_PROVIDER_ENCRYPTION_KEY))
  : undefined;
const knowledgeIndexQueue =
  !apiEnv.BUSINESS_READ_ONLY && apiEnv.REDIS_URL
    ? createKnowledgeIndexQueue(apiEnv.REDIS_URL)
    : undefined;

try {
  await seedDemoData(database.db, apiEnv.BETTER_AUTH_SECRET, {
    ...(apiKeyCipher ? { apiKeyCipher } : {}),
    ...(knowledgeIndexQueue ? { knowledgeIndexQueue } : {}),
  });
  console.log('Fictional demo accounts and ticket fixtures seeded.');
} finally {
  await knowledgeIndexQueue?.close();
  await database.pool.end();
}
