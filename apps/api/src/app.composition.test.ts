import {
  apiErrorResponseSchema,
  type CurrentUser,
  currentUserSuccessResponseSchema,
} from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

const webOrigin = 'http://localhost:3000';
const customer: CurrentUser = {
  id: 'composition-customer',
  name: 'Composition Customer',
  email: 'composition-customer@example.test',
  role: 'customer',
  status: 'active',
};
const agent: CurrentUser = {
  id: 'composition-agent',
  name: 'Composition Agent',
  email: 'composition-agent@example.test',
  role: 'agent',
  status: 'active',
};
const disabledUser: CurrentUser = { ...customer, id: 'composition-disabled', status: 'disabled' };

function createCompositionApp(currentUser: CurrentUser | null) {
  return createApp(
    webOrigin,
    async () => new Response('auth', { status: 401 }),
    async () => currentUser,
  );
}

const app = createCompositionApp(customer);
const agentApp = createCompositionApp(agent);

function corsHeaders(extra?: HeadersInit): Headers {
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

describe('composed business subrouters', () => {
  it('applies the shared validation hook in each child for JSON, query, and path failures', async () => {
    const invalidBody = await app.request('/api/v1/tickets', {
      method: 'POST',
      headers: corsHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ subject: '' }),
    });
    const invalidQuery = await app.request('/api/v1/tickets?page=zero', {
      headers: corsHeaders(),
    });
    const invalidPath = await app.request('/api/v1/tickets/not-a-uuid', {
      headers: corsHeaders(),
    });

    const bodyError = apiErrorResponseSchema.parse(await invalidBody.json());
    const queryError = apiErrorResponseSchema.parse(await invalidQuery.json());
    const pathError = apiErrorResponseSchema.parse(await invalidPath.json());

    expect(invalidBody.status).toBe(400);
    expect(bodyError.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Invalid request body',
      issues: [
        { source: 'json', path: ['subject'] },
        { source: 'json', path: ['description'] },
      ],
    });
    expect(queryError.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Invalid request parameters',
      issues: [{ source: 'query', path: ['page'] }],
    });
    expect(pathError.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      issues: [{ source: 'param', path: ['ticketId'] }],
    });
    expect(expectRequestId(invalidBody)).toBe(bodyError.meta.requestId);
    expect(invalidBody.headers.get('Access-Control-Allow-Origin')).toBe(webOrigin);
  });

  it('keeps malformed JSON distinct from schema failures on child routes', async () => {
    const malformed = await app.request('/api/v1/tickets', {
      method: 'POST',
      headers: corsHeaders({ 'Content-Type': 'application/json' }),
      body: '{broken',
    });
    const schemaFailure = await app.request('/api/v1/tickets', {
      method: 'POST',
      headers: corsHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ subject: 'Valid subject' }),
    });
    const malformedError = apiErrorResponseSchema.parse(await malformed.json());
    const schemaError = apiErrorResponseSchema.parse(await schemaFailure.json());

    expect(malformed.status).toBe(400);
    expect(malformedError.error.code).toBe('INVALID_JSON');
    expect(schemaError.error.code).toBe('VALIDATION_ERROR');
    expect(expectRequestId(malformed)).toBe(malformedError.meta.requestId);
    expect(malformed.headers.get('Access-Control-Allow-Origin')).toBe(webOrigin);
  });

  it('keeps authentication ahead of child validation and public probes unprotected', async () => {
    const unauthenticated = await createCompositionApp(null).request('/api/v1/tickets', {
      method: 'POST',
      headers: corsHeaders({ 'Content-Type': 'application/json' }),
      body: '{broken',
    });
    const disabled = await createCompositionApp(disabledUser).request('/api/v1/tickets?page=zero');
    const health = await app.request('/api/v1/health?verbose=false');
    const infrastructureHealth = await app.request('/health');

    expect(unauthenticated.status).toBe(401);
    expect(apiErrorResponseSchema.parse(await unauthenticated.json()).error.code).toBe(
      'UNAUTHORIZED',
    );
    expect(disabled.status).toBe(401);
    expect(health.status).toBe(200);
    expect(await health.json()).toMatchObject({ success: true, data: { status: 'ok' } });
    expect(await infrastructureHealth.json()).toEqual({ status: 'ok' });
  });

  it('keeps authenticated, authorized ticket operations reachable through the composed root', async () => {
    const currentUser = await app.request('/api/v1/me', { headers: corsHeaders() });
    const identity = currentUserSuccessResponseSchema.parse(await currentUser.json());
    expect(currentUser.status).toBe(200);
    expect(identity.data).toMatchObject({ id: customer.id, businessWritesAllowed: true });

    // No database is configured in this unit composition, so a reachable
    // authorized operation reaches its handler and fails as an internal error.
    const ticketList = await agentApp.request('/api/v1/tickets', { headers: corsHeaders() });
    expect(ticketList.status).toBe(500);
    expect(apiErrorResponseSchema.parse(await ticketList.json()).error.code).toBe(
      'INTERNAL_SERVER_ERROR',
    );
    expectRequestId(ticketList);
  });

  it('keeps unmatched paths and credentialed CORS preflight on the composed application', async () => {
    const unmatched = await app.request('/api/v1/unmatched', { headers: corsHeaders() });
    const preflight = await app.request('/api/v1/tickets', {
      method: 'OPTIONS',
      headers: corsHeaders({
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      }),
    });

    expect(unmatched.status).toBe(404);
    expect(apiErrorResponseSchema.parse(await unmatched.json()).error.code).toBe('NOT_FOUND');
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe(webOrigin);
    expect(preflight.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    expectRequestId(preflight);
  });

  it('keeps Better Auth outside the business envelope and allowlist', async () => {
    const allowed = await app.request('/api/auth/sign-out', {
      method: 'POST',
      headers: corsHeaders(),
    });
    const blocked = await app.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: corsHeaders(),
    });

    expect(allowed.status).toBe(401);
    expect(await allowed.text()).toBe('auth');
    expect(blocked.status).toBe(404);
    expect(await blocked.text()).toBe('Not Found');
  });
});
