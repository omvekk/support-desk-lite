import type { Hook } from '@hono/zod-validator';
import { zValidator } from '@hono/zod-validator';
import type { Context, Env } from 'hono';
import type { infer as ZodInfer, ZodIssue, ZodType } from 'zod';
import { errorResponse, toValidationIssues } from './responses.js';

type ApiValidationTarget = 'header' | 'json' | 'param' | 'query';

type ApiValidationResult =
  | { target: string; success: true; data: unknown }
  | { target: string; success: false; error: { issues: readonly ZodIssue[] } };

// Keep this media type check aligned with zValidator's JSON target behavior.
const jsonContentType = /^application\/([-a-z.]+\+)?json(;\s*[a-zA-Z0-9-]+=([^;]+))*$/i;

function validationError(
  target: ApiValidationTarget,
  error: { issues: readonly ZodIssue[] },
  context: Context,
) {
  const message = target === 'json' ? 'Invalid request body' : 'Invalid request parameters';
  return errorResponse(
    context,
    400,
    'VALIDATION_ERROR',
    message,
    toValidationIssues(error.issues, target),
  );
}

function toValidationTarget(target: string): ApiValidationTarget {
  switch (target) {
    case 'header':
    case 'json':
    case 'param':
    case 'query':
      return target;
    default:
      return 'json';
  }
}

export function apiValidationHook(result: ApiValidationResult, context: Context) {
  if (!result.success) {
    return validationError(toValidationTarget(result.target), result.error, context);
  }
}

export function apiValidator<Target extends ApiValidationTarget, Schema extends ZodType>(
  target: Target,
  schema: Schema,
) {
  const validationHook: Hook<ZodInfer<Schema>, Env, string, Target, object, Schema> = (
    result,
    context,
  ) => {
    if (!result.success) {
      return validationError(target, result.error, context);
    }
  };

  const validator = zValidator(target, schema, validationHook);

  if (target !== 'json') return validator;

  const parseJsonBeforeValidation: typeof validator = async (context, next) => {
    const contentType = context.req.header('Content-Type');
    if (contentType && jsonContentType.test(contentType)) {
      try {
        await context.req.json();
      } catch {
        return errorResponse(context, 400, 'INVALID_JSON', 'Request body must contain valid JSON');
      }
    }

    return validator(context, next);
  };

  return parseJsonBeforeValidation;
}
