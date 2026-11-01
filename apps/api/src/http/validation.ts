import type { Hook } from '@hono/zod-validator';
import { zValidator } from '@hono/zod-validator';
import type { Env } from 'hono';
import type { infer as ZodInfer, ZodType } from 'zod';
import { errorResponse, toValidationIssues } from './responses.js';

type ApiValidationTarget = 'header' | 'json' | 'param' | 'query';

// Keep this media type check aligned with zValidator's JSON target behavior.
const jsonContentType = /^application\/([-a-z.]+\+)?json(;\s*[a-zA-Z0-9-]+=([^;]+))*$/i;

export function apiValidator<Target extends ApiValidationTarget, Schema extends ZodType>(
  target: Target,
  schema: Schema,
) {
  const validationHook: Hook<ZodInfer<Schema>, Env, string, Target, object, Schema> = (
    result,
    context,
  ) => {
    if (!result.success) {
      const message = target === 'json' ? 'Invalid request body' : 'Invalid request parameters';
      return errorResponse(
        context,
        400,
        'VALIDATION_ERROR',
        message,
        toValidationIssues(result.error.issues, target),
      );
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
