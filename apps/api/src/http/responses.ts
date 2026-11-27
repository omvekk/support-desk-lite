import { randomUUID } from 'node:crypto';
import {
  type ApiErrorCode,
  type ApiSuccessResponse,
  type ApiValidationIssue,
  apiErrorResponseSchema,
  apiValidationIssueSchema,
  type CurrentUser,
} from '@repo/contracts';
import type { Context, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { requestId } from 'hono/request-id';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ZodIssue, ZodType } from 'zod';

export type ApiEnv = {
  Bindings: {
    incoming?: {
      socket?: { remoteAddress?: string };
    };
  };
  Variables: {
    requestId: string;
    jsonParseFailed: boolean;
    currentUser: CurrentUser;
  };
};

export class ApiError extends Error {
  readonly issues: ApiValidationIssue[] | undefined;

  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ApiErrorCode,
    readonly publicMessage: string,
    issues?: ApiValidationIssue[],
  ) {
    super(publicMessage);
    this.name = 'ApiError';
    this.issues = issues;
  }
}

export const requestIdMiddleware: MiddlewareHandler<ApiEnv> = requestId({ limitLength: 0 });

/**
 * Records JSON parser failures at the parser boundary. OpenAPI's generated
 * validator converts those failures to HTTPException, so the error boundary
 * must not infer the parse stage from framework-specific exception text.
 */
export const trackJsonParseFailuresMiddleware: MiddlewareHandler<ApiEnv> = async (
  context,
  next,
) => {
  context.set('jsonParseFailed', false);
  const request = context.req;
  const parseJson = request.json.bind(request);
  request.json = async () => {
    try {
      return await parseJson();
    } catch (error) {
      context.set('jsonParseFailed', true);
      throw error;
    }
  };
  await next();
};

export const apiErrorBoundaryMiddleware: MiddlewareHandler<ApiEnv> = async (context, next) => {
  try {
    await next();
  } catch (error) {
    const normalizedError =
      error instanceof Error ? error : new Error('Unhandled non-error exception');
    return handleApiError(normalizedError, context);
  }
};

export function toValidationIssues(
  issues: readonly ZodIssue[],
  source: ApiValidationIssue['source'],
): ApiValidationIssue[] {
  return issues.map((issue) => {
    const code = normalizeIssueCode(issue.code);

    return apiValidationIssueSchema.parse({
      source,
      path: issue.path,
      code,
      message: validationMessage(code),
    });
  });
}

function normalizeIssueCode(code: string): ApiValidationIssue['code'] {
  switch (code) {
    case 'invalid_format':
    case 'invalid_type':
    case 'too_big':
    case 'too_small':
      return code;
    case 'custom':
      return 'custom';
    default:
      return 'invalid_value';
  }
}

function validationMessage(code: ApiValidationIssue['code']): string {
  switch (code) {
    case 'invalid_type':
      return 'Invalid value type';
    case 'too_big':
      return 'Value is too large';
    case 'too_small':
      return 'Value is too small';
    case 'invalid_format':
      return 'Invalid value format';
    case 'custom':
      return 'Invalid value';
    default:
      return 'Invalid value';
  }
}

export function errorResponse<Status extends ContentfulStatusCode>(
  context: Context,
  status: Status,
  code: ApiErrorCode,
  message: string,
  issues?: ApiValidationIssue[],
) {
  const requestId = context.res.headers.get('X-Request-Id') ?? randomUUID();
  const body = apiErrorResponseSchema.parse({
    success: false,
    error: { code, message, ...(issues ? { issues } : {}) },
    meta: { requestId },
  });

  context.header('X-Request-Id', body.meta.requestId);
  return context.json(body, status);
}

function successBody<T>(context: Context<ApiEnv>, data: T, schema: ZodType<ApiSuccessResponse<T>>) {
  return schema.parse({
    success: true,
    data,
    meta: { requestId: context.get('requestId') },
  });
}

export function successResponse<T>(
  context: Context<ApiEnv>,
  data: T,
  schema: ZodType<ApiSuccessResponse<T>>,
) {
  const body = successBody(context, data, schema);
  context.header('X-Request-Id', body.meta.requestId);
  return context.json(body, 200);
}

export function createdResponse<T>(
  context: Context<ApiEnv>,
  data: T,
  schema: ZodType<ApiSuccessResponse<T>>,
) {
  const body = successBody(context, data, schema);
  context.header('X-Request-Id', body.meta.requestId);
  return context.json(body, 201);
}

function httpErrorDetails(status: number): { code: ApiErrorCode; message: string } {
  switch (status) {
    case 400:
      return { code: 'BAD_REQUEST', message: 'Invalid request' };
    case 401:
      return { code: 'UNAUTHORIZED', message: 'Authentication is required' };
    case 403:
      return { code: 'FORBIDDEN', message: 'Access is forbidden' };
    case 404:
      return { code: 'NOT_FOUND', message: 'Resource not found' };
    case 405:
      return { code: 'METHOD_NOT_ALLOWED', message: 'Method is not allowed' };
    case 408:
      return { code: 'REQUEST_TIMEOUT', message: 'Request timed out' };
    case 409:
      return { code: 'CONFLICT', message: 'Request conflicts with the current resource state' };
    case 413:
      return { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' };
    case 415:
      return { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Unsupported media type' };
    case 422:
      return { code: 'UNPROCESSABLE_ENTITY', message: 'Request could not be processed' };
    case 429:
      return { code: 'TOO_MANY_REQUESTS', message: 'Too many requests' };
    default:
      return { code: 'REQUEST_ERROR', message: 'Request failed' };
  }
}

const protocolHeadersToPreserve = ['allow', 'retry-after', 'www-authenticate'];

function redactDiagnostic(value: string): string {
  return value
    .replace(/\b(postgres(?:ql)?:\/\/)[^\s]+/gi, '$1[redacted]')
    .replace(/\bBearer\s+[^\s]+/gi, 'Bearer [redacted]')
    .replace(
      /\b(database_url|password|token|secret|api[_-]?key)\s*[:=]\s*([^\s&,;]+)/gi,
      '$1=[redacted]',
    );
}

function logServerError(error: Error, context: Context<ApiEnv>, status: number): void {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'api_request_failed',
      requestId: context.get('requestId'),
      method: context.req.method,
      path: context.req.path,
      status,
      error: {
        name: error.name,
        message: redactDiagnostic(error.message),
        ...(error.stack ? { stack: redactDiagnostic(error.stack) } : {}),
      },
    }),
  );
}

export function handleApiError(error: Error, context: Context<ApiEnv>) {
  if (context.get('jsonParseFailed')) {
    return errorResponse(context, 400, 'INVALID_JSON', 'Request body must contain valid JSON');
  }

  let status = 500;
  let code: ApiErrorCode = 'INTERNAL_SERVER_ERROR';
  let message = 'Internal server error';
  let issues: ApiValidationIssue[] | undefined;

  if (error instanceof ApiError) {
    status = error.status;
    code = error.code;
    message = error.publicMessage;
    issues = error.issues;
  } else if (error instanceof HTTPException) {
    status = error.status;
    if (status < 500) {
      ({ code, message } = httpErrorDetails(status));
      for (const header of protocolHeadersToPreserve) {
        const value = error.res?.headers.get(header);
        if (value) context.header(header, value);
      }
    }
  }

  if (status >= 500) {
    status = 500;
    code = 'INTERNAL_SERVER_ERROR';
    message = 'Internal server error';
    logServerError(error, context, status);
  }

  return errorResponse(context, status as ContentfulStatusCode, code, message, issues);
}

export function notFoundResponse(context: Context) {
  return errorResponse(context, 404, 'NOT_FOUND', 'Resource not found');
}
