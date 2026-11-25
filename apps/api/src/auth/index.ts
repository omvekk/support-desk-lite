import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { authSchema, type DatabaseClient } from '@repo/db';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { betterAuth } from 'better-auth/minimal';
import { eq } from 'drizzle-orm';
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
      transaction: true,
    }),
    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'customer',
          input: false,
        },
        status: {
          type: 'string',
          required: false,
          defaultValue: 'active',
          input: false,
        },
      },
    },
    emailAndPassword: { enabled: true, disableSignUp: true },
    // Better Auth exposes a broad account API by default. The HTTP entrypoint
    // below also enforces this allowlist; these disabled paths document the
    // bundled endpoints that must remain unavailable for this product.
    disabledPaths: [
      '/sign-up/email',
      '/sign-in/social',
      '/callback/:id',
      '/reset-password',
      '/reset-password/:token',
      '/verify-password',
      '/verify-email',
      '/send-verification-email',
      '/change-email',
      '/change-password',
      '/set-password',
      '/update-session',
      '/update-user',
      '/delete-user',
      '/delete-user/callback',
      '/request-password-reset',
      '/list-sessions',
      '/revoke-session',
      '/revoke-sessions',
      '/revoke-other-sessions',
      '/list-accounts',
      '/link-social',
      '/unlink-account',
      '/get-access-token',
      '/refresh-token',
      '/account-info',
    ],
    hooks: {
      before: createAuthMiddleware(async (context) => {
        if (context.path !== '/sign-in/email') return;

        const email = context.body?.email;
        if (typeof email !== 'string') return;

        const [account] = await database
          .select({ status: authSchema.user.status })
          .from(authSchema.user)
          .where(eq(authSchema.user.email, email.trim().toLowerCase()))
          .limit(1);

        if (account?.status === 'disabled') {
          throw new APIError('UNAUTHORIZED', { message: 'Invalid email or password' });
        }
      }),
    },
  });
}

export type AuthHandler = (request: Request) => Promise<Response>;
export type AuthInstance = ReturnType<typeof createAuth>;
