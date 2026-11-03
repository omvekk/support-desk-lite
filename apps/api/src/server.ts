import { serve } from '@hono/node-server';
import { createDbClient } from '@repo/db';
import { createApp } from './app.js';
import { createCurrentUserResolver } from './auth/identity.js';
import { createAuth } from './auth/index.js';
import { apiEnv } from './env.js';

const database = createDbClient(apiEnv.DATABASE_URL);
const auth = createAuth(database.db, apiEnv);
const app = createApp(
  apiEnv.WEB_ORIGIN,
  (request) => auth.handler(request),
  createCurrentUserResolver(auth, database.db),
  { database: database.db, businessWritesAllowed: !apiEnv.BUSINESS_READ_ONLY },
);
const server = serve({ fetch: app.fetch, hostname: apiEnv.HOST, port: apiEnv.PORT }, (info) =>
  console.log(`API listening on http://${info.address}:${info.port}`),
);

const shutdown = () => {
  server.close();
  void database.pool.end();
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
