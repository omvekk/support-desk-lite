import type { Context } from 'hono';
import type { ApiEnv } from '../http/responses.js';
import type { AuthHandler } from './index.js';

// Ticket 02 requires session access for sign-in, sign-out and session checks;
// profile, credential, account, OAuth and session-management endpoints remain
// unavailable. Keep this Hono boundary in sync with createAuth.disabledPaths.
const allowedAuthRequests = new Set([
  'GET /api/auth/get-session',
  'POST /api/auth/sign-in/email',
  'POST /api/auth/sign-out',
]);

/**
 * Adapts Better Auth to the API's Hono instance. Better Auth keeps its own
 * request/response protocol and is deliberately outside the business OpenAPI
 * document; only the allowlisted session endpoints are reachable.
 */
export function createBetterAuthEntrypoint(authHandler: AuthHandler) {
  return (context: Context<ApiEnv>) => {
    const requestKey = `${context.req.method} ${new URL(context.req.url).pathname}`;
    if (!allowedAuthRequests.has(requestKey)) {
      return new Response('Not Found', { status: 404 });
    }

    const headers = new Headers(context.req.raw.headers);
    headers.delete('x-forwarded-for');
    const directPeer = context.env?.incoming?.socket?.remoteAddress;
    if (directPeer) headers.set('x-forwarded-for', directPeer);

    return authHandler(new Request(context.req.raw, { headers }));
  };
}
