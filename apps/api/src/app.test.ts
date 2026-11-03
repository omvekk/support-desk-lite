import {
  apiErrorResponseSchema,
  apiHealthSuccessResponseSchema,
  apiSuccessResponseSchema,
  currentUserSuccessResponseSchema,
} from '@repo/contracts';
import { HTTPException } from 'hono/http-exception';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from './app.js';
import { ApiError } from './http/responses.js';
import { apiValidator } from './http/validation.js';

const webOrigin = 'http://localhost:3000';
const jsonInputSchema = z.object({ name: z.string().min(1) });
const app = createApp(webOrigin, async () => new Response(null, { status: 404 }))
  .post('/api/v1/test/json', apiValidator('json', jsonInputSchema), (context) =>
    context.json(context.req.valid('json')),
  )
  .get(
    '/api/v1/test/query',
    apiValidator('query', z.object({ count: z.coerce.number().int() })),
    (context) => context.text(String(context.req.valid('query').count * 2)),
  )
  .get(
    '/api/v1/test/param/:userId',
    apiValidator('param', z.object({ userId: z.string().min(1) })),
    (context) => context.text(context.req.valid('param').userId.toUpperCase()),
  )
  .get(
    '/api/v1/test/header',
    apiValidator('header', z.object({ 'x-user-role': z.enum(['reader', 'admin']) })),
    (context) => context.text(context.req.valid('header')['x-user-role'].toUpperCase()),
  )
  .get('/api/v1/test/expected', () => {
    throw new ApiError(409, 'CONFLICT', 'The resource is already active');
  })
  .get('/api/v1/test/http-400', () => {
    throw new HTTPException(400, { message: 'Malformed JSON in request body' });
  })
  .get('/api/v1/test/http-exception', () => {
    throw new HTTPException(401, {
      message: 'private framework message',
      res: new Response(null, {
        headers: {
          'WWW-Authenticate': 'Bearer realm="api"',
          'X-Internal-Secret': 'must-not-leak',
          'Set-Cookie': 'session=must-not-leak',
        },
      }),
    });
  })
  .get('/api/v1/test/retry-after', () => {
    throw new HTTPException(429, {
      res: new Response(null, {
        headers: { 'Retry-After': '30', 'X-Internal-Secret': 'must-not-leak' },
      }),
    });
  })
  .get('/api/v1/test/method-not-allowed', () => {
    throw new HTTPException(405, {
      res: new Response(null, {
        headers: { Allow: 'GET, POST', 'X-Internal-Secret': 'must-not-leak' },
      }),
    });
  })
  .get('/api/v1/test/unexpected', () => {
    throw new Error(
      'postgresql://db-user:db-password@db.internal/app password=pass-secret api_key=key-secret Bearer bearer-secret',
    );
  })
  .get('/api/v1/test/invalid-output', (context) => {
    const schema = apiSuccessResponseSchema(z.object({ status: z.literal('ok') }));
    const body = schema.parse({
      success: true,
      data: { status: 'failed' },
      meta: { requestId: context.get('requestId') },
    });
    return context.json(body);
  });

function corsRequestHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  headers.set('Origin', webOrigin);
  return headers;
}

function expectRequestId(response: Response): string {
  const requestId = response.headers.get('X-Request-Id');
  expect(requestId).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  return requestId ?? '';
}

function expectCorsHeaders(response: Response): string {
  const requestId = expectRequestId(response);
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe(webOrigin);
  expect(response.headers.get('Access-Control-Expose-Headers')).toContain('X-Request-Id');
  return requestId;
}

describe('health routes', () => {
  it('keeps the infrastructure health endpoint independent of the API envelope', async () => {
    const response = await app.request('/health');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
    expectRequestId(response);
  });

  it('returns a shared, validated response envelope for versioned health', async () => {
    const response = await app.request('/api/v1/health?verbose=false', {
      headers: corsRequestHeaders(),
    });
    const body = apiHealthSuccessResponseSchema.parse(await response.json());

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ success: true, data: { status: 'ok', apiVersion: 'v1' } });
    expect(expectCorsHeaders(response)).toBe(body.meta.requestId);
  });

  it('returns safe field details for invalid query parameters', async () => {
    const response = await app.request('/api/v1/health?verbose=secret-value', {
      headers: corsRequestHeaders(),
    });
    const error = apiErrorResponseSchema.parse(await response.json());

    expect(response.status).toBe(400);
    expect(error.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Invalid request parameters',
      issues: [
        { source: 'query', path: ['verbose'], code: 'invalid_value', message: 'Invalid value' },
      ],
    });
    expect(JSON.stringify(error)).not.toContain('secret-value');
    expect(expectCorsHeaders(response)).toBe(error.meta.requestId);
  });

  it('formats unknown API routes as shared JSON errors with CORS and request ID', async () => {
    const response = await app.request('/api/v1/missing', { headers: corsRequestHeaders() });
    const error = apiErrorResponseSchema.parse(await response.json());

    expect(response.status).toBe(404);
    expect(error.error.code).toBe('NOT_FOUND');
    expect(expectCorsHeaders(response)).toBe(error.meta.requestId);
  });

  it('formats unmatched non-versioned paths as JSON errors too', async () => {
    const response = await app.request('/missing');

    expect(response.status).toBe(404);
    expect(apiErrorResponseSchema.parse(await response.json()).error.code).toBe('NOT_FOUND');
    expectRequestId(response);
  });

  it('keeps request IDs and CORS headers on preflight responses', async () => {
    const response = await app.request('/api/v1/test/json', {
      method: 'OPTIONS',
      headers: corsRequestHeaders({
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      }),
    });

    expect(response.status).toBe(204);
    expectCorsHeaders(response);
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  });
});

describe('current-user route contract', () => {
  it('returns the authenticated server identity and publishes its OpenAPI errors', async () => {
    const currentUser = {
      id: 'agent-123',
      name: 'Chen Mu',
      email: 'chen@example.test',
      role: 'agent' as const,
      status: 'active' as const,
    };
    const currentUserApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      async () => currentUser,
    );

    const response = await currentUserApp.request('/api/v1/me?role=admin', {
      headers: corsRequestHeaders(),
    });
    const body = currentUserSuccessResponseSchema.parse(await response.json());
    const openApiResponse = await currentUserApp.request('/api/v1/openapi.json');
    const openApi = (await openApiResponse.json()) as {
      paths: Record<string, { get?: { responses: Record<string, unknown> } }>;
    };

    expect(response.status).toBe(200);
    expect(body.data).toEqual({ ...currentUser, businessWritesAllowed: true });
    expect(body.data.role).not.toBe('admin');
    expect(expectCorsHeaders(response)).toBe(body.meta.requestId);
    expect(openApi.paths['/api/v1/me']?.get?.responses).toHaveProperty('401');
  });

  it('rejects requests without an active server identity', async () => {
    const currentUserApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      async () => null,
    );

    const response = await currentUserApp.request('/api/v1/me', {
      headers: corsRequestHeaders(),
    });
    const body = apiErrorResponseSchema.parse(await response.json());

    expect(response.status).toBe(401);
    expect(body.error.code).toBe('UNAUTHORIZED');
    expect(expectCorsHeaders(response)).toBe(body.meta.requestId);
  });
});

describe('manual analysis resubmission route contract', () => {
  it('publishes the explicit submission operation and its success and failure responses', async () => {
    const app = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      async () => null,
    );
    const response = await app.request('/api/v1/openapi.json');
    const openApi = (await response.json()) as {
      paths: Record<string, { post?: { responses: Record<string, unknown> } }>;
    };
    const operation = openApi.paths['/api/v1/tickets/{ticketId}/analysis-submissions']?.post;

    expect(response.status).toBe(200);
    expect(operation?.responses).toHaveProperty('201');
    expect(operation?.responses).toHaveProperty('400');
    expect(operation?.responses).toHaveProperty('401');
    expect(operation?.responses).toHaveProperty('403');
    expect(operation?.responses).toHaveProperty('404');
    expect(operation?.responses).toHaveProperty('409');
    expect(operation?.responses).toHaveProperty('500');
  });
});

describe('Better Auth rate-limit client identity', () => {
  it('replaces spoofable forwarded IP with the direct Node socket peer', async () => {
    let observedForwardedFor: string | null = null;
    const authApp = createApp(webOrigin, async (request) => {
      observedForwardedFor = request.headers.get('x-forwarded-for');
      return new Response(null, { status: 204 });
    });

    const response = await authApp.request(
      '/api/auth/sign-out',
      {
        method: 'POST',
        headers: corsRequestHeaders({ 'X-Forwarded-For': '198.51.100.88' }),
      },
      { incoming: { socket: { remoteAddress: '203.0.113.42' } } },
    );

    expect(response.status).toBe(204);
    expect(observedForwardedFor).toBe('203.0.113.42');
  });

  it('removes client-supplied forwarded IP when no trusted socket binding exists', async () => {
    let observedForwardedFor: string | null = null;
    const authApp = createApp(webOrigin, async (request) => {
      observedForwardedFor = request.headers.get('x-forwarded-for');
      return new Response(null, { status: 204 });
    });

    const response = await authApp.request('/api/auth/sign-out', {
      method: 'POST',
      headers: corsRequestHeaders({ 'X-Forwarded-For': '198.51.100.88' }),
    });

    expect(response.status).toBe(204);
    expect(observedForwardedFor).toBeNull();
  });
});

describe('Better Auth route', () => {
  it('forwards auth requests and preserves cookies with credential CORS', async () => {
    let forwardedRequest: Request | undefined;
    const authApp = createApp(webOrigin, async (request) => {
      forwardedRequest = request;
      return new Response('signed in', {
        status: 201,
        headers: {
          'Set-Cookie': 'better-auth.session_token=opaque; Path=/; HttpOnly; SameSite=Lax',
        },
      });
    });
    const response = await authApp.request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: corsRequestHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email: 'ada@example.com', password: 'password' }),
    });

    expect(response.status).toBe(201);
    expect(await response.text()).toBe('signed in');
    expect(response.headers.get('Set-Cookie')).toContain('better-auth.session_token=opaque');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(webOrigin);
    expect(response.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    expectRequestId(response);
    if (!forwardedRequest) throw new Error('Better Auth handler was not called');
    expect(forwardedRequest.method).toBe('POST');
    expect(new URL(forwardedRequest.url).pathname).toBe('/api/auth/sign-in/email');
    await expect(forwardedRequest.text()).resolves.toContain('ada@example.com');
  });
});

describe('API error handling', () => {
  it('classifies JSON parsing failures separately from schema failures', async () => {
    const invalidJson = await app.request('/api/v1/test/json', {
      method: 'POST',
      headers: corsRequestHeaders({ 'Content-Type': 'application/json' }),
      body: '{broken',
    });
    const malformedVendorJson = await app.request('/api/v1/test/json', {
      method: 'POST',
      headers: corsRequestHeaders({ 'Content-Type': 'application/problem+json' }),
      body: '{broken',
    });
    const invalidBody = await app.request('/api/v1/test/json', {
      method: 'POST',
      headers: corsRequestHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ name: '' }),
    });
    const malformedTextBody = await app.request('/api/v1/test/json', {
      method: 'POST',
      headers: corsRequestHeaders({ 'Content-Type': 'text/plain' }),
      body: '{broken',
    });

    const invalidJsonError = apiErrorResponseSchema.parse(await invalidJson.json());
    const malformedVendorJsonError = apiErrorResponseSchema.parse(await malformedVendorJson.json());
    const invalidBodyError = apiErrorResponseSchema.parse(await invalidBody.json());
    const malformedTextBodyError = apiErrorResponseSchema.parse(await malformedTextBody.json());
    expect(invalidJson.status).toBe(400);
    expect(invalidJsonError.error.code).toBe('INVALID_JSON');
    expect(expectCorsHeaders(invalidJson)).toBe(invalidJsonError.meta.requestId);
    expect(malformedVendorJsonError.error.code).toBe('INVALID_JSON');
    expect(expectCorsHeaders(malformedVendorJson)).toBe(malformedVendorJsonError.meta.requestId);
    expect(invalidBody.status).toBe(400);
    expect(invalidBodyError.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      issues: [{ source: 'json', path: ['name'], code: 'too_small' }],
    });
    expect(expectCorsHeaders(invalidBody)).toBe(invalidBodyError.meta.requestId);
    expect(malformedTextBodyError.error.code).toBe('VALIDATION_ERROR');
    expect(expectCorsHeaders(malformedTextBody)).toBe(malformedTextBodyError.meta.requestId);
  });

  it('does not classify unrelated HTTP 400 exceptions as invalid JSON', async () => {
    const response = await app.request('/api/v1/test/http-400', {
      headers: corsRequestHeaders(),
    });
    const error = apiErrorResponseSchema.parse(await response.json());

    expect(response.status).toBe(400);
    expect(error.error.code).toBe('BAD_REQUEST');
    expect(expectCorsHeaders(response)).toBe(error.meta.requestId);
  });

  it('returns the explicit safe details for expected errors', async () => {
    const response = await app.request('/api/v1/test/expected', {
      headers: corsRequestHeaders(),
    });
    const body = apiErrorResponseSchema.parse(await response.json());

    expect(response.status).toBe(409);
    expect(body.error).toMatchObject({
      code: 'CONFLICT',
      message: 'The resource is already active',
    });
    expect(expectCorsHeaders(response)).toBe(body.meta.requestId);
  });

  it('treats invalid server response data as an internal failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const response = await app.request('/api/v1/test/invalid-output', {
        headers: corsRequestHeaders(),
      });
      const body = apiErrorResponseSchema.parse(await response.json());

      expect(response.status).toBe(500);
      expect(body.error).toMatchObject({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      });
      expect(expectCorsHeaders(response)).toBe(body.meta.requestId);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('maps framework exceptions safely and preserves only allowed protocol headers', async () => {
    const unauthorized = await app.request('/api/v1/test/http-exception', {
      headers: corsRequestHeaders(),
    });
    const unauthorizedBody = apiErrorResponseSchema.parse(await unauthorized.json());

    expect(unauthorized.status).toBe(401);
    expect(unauthorizedBody.error).toMatchObject({
      code: 'UNAUTHORIZED',
      message: 'Authentication is required',
    });
    expect(unauthorizedBody.error.message).not.toContain('private framework message');
    expect(unauthorized.headers.get('WWW-Authenticate')).toBe('Bearer realm="api"');
    expect(unauthorized.headers.get('X-Internal-Secret')).toBeNull();
    expect(unauthorized.headers.get('Set-Cookie')).toBeNull();
    expect(expectCorsHeaders(unauthorized)).toBe(unauthorizedBody.meta.requestId);

    const retryAfter = await app.request('/api/v1/test/retry-after', {
      headers: corsRequestHeaders(),
    });
    const retryAfterBody = apiErrorResponseSchema.parse(await retryAfter.json());
    expect(retryAfter.status).toBe(429);
    expect(retryAfter.headers.get('Retry-After')).toBe('30');
    expect(retryAfter.headers.get('X-Internal-Secret')).toBeNull();
    expect(expectCorsHeaders(retryAfter)).toBe(retryAfterBody.meta.requestId);

    const methodNotAllowed = await app.request('/api/v1/test/method-not-allowed', {
      headers: corsRequestHeaders(),
    });
    const methodNotAllowedBody = apiErrorResponseSchema.parse(await methodNotAllowed.json());
    expect(methodNotAllowed.status).toBe(405);
    expect(methodNotAllowed.headers.get('Allow')).toBe('GET, POST');
    expect(methodNotAllowed.headers.get('X-Internal-Secret')).toBeNull();
    expect(expectCorsHeaders(methodNotAllowed)).toBe(methodNotAllowedBody.meta.requestId);
  });

  it('ignores a client-supplied request ID and redacts sensitive diagnostics', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const response = await app.request('/api/v1/test/unexpected', {
        headers: corsRequestHeaders({ 'X-Request-Id': 'client-controlled-id' }),
      });
      const body = apiErrorResponseSchema.parse(await response.json());
      const responseRequestId = expectCorsHeaders(response);
      const log = String(errorSpy.mock.calls[0]?.[0]);

      expect(response.status).toBe(500);
      expect(body.error).toMatchObject({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      });
      expect(responseRequestId).not.toBe('client-controlled-id');
      expect(responseRequestId).toBe(body.meta.requestId);
      expect(log).toContain(`"requestId":"${responseRequestId}"`);
      expect(log).toContain('postgresql://[redacted]');
      for (const secret of [
        'db-password',
        'pass-secret',
        'key-secret',
        'bearer-secret',
        'client-controlled-id',
      ]) {
        expect(log).not.toContain(secret);
        expect(JSON.stringify(body)).not.toContain(secret);
      }
      expect(expectCorsHeaders(response)).toBe(body.meta.requestId);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('keeps query, param, header, and JSON validator outputs correctly typed', async () => {
    const query = await app.request('/api/v1/test/query?count=3', {
      headers: corsRequestHeaders(),
    });
    const param = await app.request('/api/v1/test/param/alex', {
      headers: corsRequestHeaders(),
    });
    const header = await app.request('/api/v1/test/header', {
      headers: corsRequestHeaders({ 'X-User-Role': 'admin' }),
    });
    const json = await app.request('/api/v1/test/json', {
      method: 'POST',
      headers: corsRequestHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ name: 'Ada' }),
    });

    expect(await query.text()).toBe('6');
    expect(await param.text()).toBe('ALEX');
    expect(await header.text()).toBe('ADMIN');
    expect(await json.json()).toEqual({ name: 'Ada' });
  });
});
