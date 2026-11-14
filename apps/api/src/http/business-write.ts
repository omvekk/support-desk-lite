import type { Context } from 'hono';
import { type ApiEnv, errorResponse } from './responses.js';

export type ReadOnlyBusinessWriteFailure = {
  status: 403;
  code: 'READ_ONLY_MODE';
  message: 'Business writes are disabled in read-only mode';
};

export function readOnlyBusinessWriteFailure(
  businessWritesAllowed: boolean,
): ReadOnlyBusinessWriteFailure | undefined {
  if (businessWritesAllowed) return undefined;

  return {
    status: 403,
    code: 'READ_ONLY_MODE',
    message: 'Business writes are disabled in read-only mode',
  };
}

export function readOnlyBusinessWriteResponse(
  context: Context<ApiEnv>,
  businessWritesAllowed: boolean,
): Response | undefined {
  const failure = readOnlyBusinessWriteFailure(businessWritesAllowed);
  if (!failure) return undefined;

  return errorResponse(context, failure.status, failure.code, failure.message);
}
