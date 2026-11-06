import type { Context } from 'hono';
import type { ApiEnv } from '../http/responses.js';

/** Infrastructure liveness probe; it does not use the business response envelope. */
export function infrastructureHealthHandler(context: Context<ApiEnv>) {
  return context.json({ status: 'ok' as const });
}
