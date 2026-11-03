import type { Context } from 'hono';
import { type ApiEnv, errorResponse } from './responses.js';

export function readOnlyBusinessWriteResponse(
  context: Context<ApiEnv>,
  businessWritesAllowed: boolean,
): Response | undefined {
  if (businessWritesAllowed) return undefined;

  return errorResponse(
    context,
    403,
    'READ_ONLY_MODE',
    'Business writes are disabled in read-only mode',
  );
}
