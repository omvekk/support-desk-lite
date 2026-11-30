import { serve } from '@hono/node-server';
import { createDbClient } from '@repo/db';
import { createTicketAnalysisQueue } from './analysis/queue.js';
import { createApp } from './app.js';
import { createCurrentUserResolver } from './auth/identity.js';
import { createAuth } from './auth/index.js';
import type { ApiConfig } from './config/env.js';
import { createKnowledgeIndexQueue } from './knowledge/index-queue.js';
import { createApiKeyCipher, decodeApiKeyEncryptionKey } from './providers/api-key-cipher.js';

export function startServer(
  apiEnv: ApiConfig,
  authOptions?: Pick<Parameters<typeof createAuth>[1], 'rateLimit'>,
) {
  if (!apiEnv.BUSINESS_READ_ONLY && !apiEnv.REDIS_URL) {
    throw new Error('REDIS_URL is required when business writes are enabled');
  }
  if (!apiEnv.BUSINESS_READ_ONLY && !apiEnv.AI_PROVIDER_ENCRYPTION_KEY) {
    throw new Error('AI_PROVIDER_ENCRYPTION_KEY is required when business writes are enabled');
  }
  const apiKeyCipher = apiEnv.AI_PROVIDER_ENCRYPTION_KEY
    ? createApiKeyCipher(decodeApiKeyEncryptionKey(apiEnv.AI_PROVIDER_ENCRYPTION_KEY))
    : undefined;
  const analysisQueue =
    !apiEnv.BUSINESS_READ_ONLY && apiEnv.REDIS_URL
      ? createTicketAnalysisQueue(apiEnv.REDIS_URL)
      : undefined;
  const knowledgeIndexQueue =
    !apiEnv.BUSINESS_READ_ONLY && apiEnv.REDIS_URL
      ? createKnowledgeIndexQueue(apiEnv.REDIS_URL)
      : undefined;
  const database = createDbClient(apiEnv.DATABASE_URL);
  const auth = createAuth(database.db, { ...apiEnv, ...authOptions });
  const app = createApp(
    apiEnv.WEB_ORIGIN,
    (request) => auth.handler(request),
    createCurrentUserResolver(auth, database.db),
    {
      auth,
      database: database.db,
      businessWritesAllowed: !apiEnv.BUSINESS_READ_ONLY,
      ...(analysisQueue ? { analysisQueue } : {}),
      ...(knowledgeIndexQueue ? { knowledgeIndexQueue } : {}),
      ...(apiKeyCipher ? { apiKeyCipher } : {}),
    },
  );
  const server = serve({ fetch: app.fetch, hostname: apiEnv.HOST, port: apiEnv.PORT }, (info) =>
    console.log(`API listening on http://${info.address}:${info.port}`),
  );

  const shutdown = async () => {
    server.close();
    await analysisQueue?.close();
    await knowledgeIndexQueue?.close();
    await database.pool.end();
  };

  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}
