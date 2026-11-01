import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

const rootEnvPath = new URL('../../apps/api/.env.local', import.meta.url);
if (existsSync(rootEnvPath)) {
  process.loadEnvFile(rootEnvPath);
}

const databaseUrl = process.env.DATABASE_URL;

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './drizzle',
  ...(databaseUrl ? { dbCredentials: { url: databaseUrl } } : {}),
});
