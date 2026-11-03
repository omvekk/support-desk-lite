import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { authSchema, type DatabaseClient } from '@repo/db';
import { betterAuth } from 'better-auth/minimal';
import type { ApiConfig } from '../config/env.js';

type AuthConfig = Pick<ApiConfig, 'BETTER_AUTH_SECRET' | 'BETTER_AUTH_URL' | 'WEB_ORIGIN'>;

export function createAuth(database: DatabaseClient['db'], config: AuthConfig) {
  return betterAuth({
    appName: 'TypeScript Fullstack Starter',
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: [config.WEB_ORIGIN],
    database: drizzleAdapter(database, {
      provider: 'pg',
      schema: authSchema,
    }),
    emailAndPassword: { enabled: true, disableSignUp: true },
  });
}

export type AuthHandler = (request: Request) => Promise<Response>;
