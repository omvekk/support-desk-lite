import {
  apiErrorResponseSchema,
  apiHealthSuccessResponseSchema,
  createTicketRequestSchema,
  currentUserSuccessResponseSchema,
  ticketAssigneeUpdateRequestSchema,
  ticketCreateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
  ticketFieldsUpdateRequestSchema,
  ticketStateChangeSuccessResponseSchema,
} from '@repo/contracts';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

type MediaType = { examples?: Record<string, { value: unknown }> };
type Operation = {
  operationId?: string;
  summary?: string;
  description?: string;
  tags?: string[];
  parameters?: Array<{ name: string; in: string; description?: string }>;
  requestBody?: { content?: Record<string, MediaType> };
  responses?: Record<string, { content?: Record<string, MediaType>; description?: string }>;
};
type OpenApiDocument = {
  info: { title: string; description?: string };
  tags?: Array<{ name: string; description?: string }>;
  paths: Record<string, Partial<Record<'get' | 'post' | 'patch', Operation>>>;
  components?: { securitySchemes?: Record<string, { type?: string; scheme?: string }> };
};

const api = createApp('http://localhost:3000', async () => new Response(null, { status: 404 }));

async function readOpenApiDocument() {
  const response = await api.request('/api/v1/openapi.json');
  expect(response.status).toBe(200);
  return (await response.json()) as OpenApiDocument;
}

function getOperation(document: OpenApiDocument, path: string, method: 'get' | 'post' | 'patch') {
  const operation = document.paths[path]?.[method];
  if (!operation) throw new Error(`Missing OpenAPI operation: ${method.toUpperCase()} ${path}`);
  return operation;
}

function getResponseExample(operation: Operation, status: number, name: string) {
  const value =
    operation.responses?.[String(status)]?.content?.['application/json']?.examples?.[name]?.value;
  if (value === undefined) throw new Error(`Missing ${status} response example: ${name}`);
  return value;
}

function getRequestExample(operation: Operation, name: string) {
  const value = operation.requestBody?.content?.['application/json']?.examples?.[name]?.value;
  if (value === undefined) throw new Error(`Missing request example: ${name}`);
  return value;
}

describe('Scalar OpenAPI presentation', () => {
  it('serves authenticated and anonymous safe reads in both deployment modes', async () => {
    const currentUser = {
      id: 'openapi-mode-admin',
      name: 'OpenAPI Mode Admin',
      email: 'openapi-mode-admin@example.test',
      role: 'admin' as const,
      status: 'active' as const,
    };

    for (const businessWritesAllowed of [true, false]) {
      const deploymentApp = createApp(
        'http://localhost:3000',
        async () => new Response(null, { status: 404 }),
        async () => currentUser,
        { businessWritesAllowed },
      );
      const anonymousApp = createApp(
        'http://localhost:3000',
        async () => new Response(null, { status: 404 }),
        async () => null,
        { businessWritesAllowed },
      );

      const healthResponse = await deploymentApp.request('/api/v1/health');
      const health = apiHealthSuccessResponseSchema.parse(await healthResponse.json());
      expect(healthResponse.status).toBe(200);
      expect(healthResponse.headers.get('X-Request-Id')).toBe(health.meta.requestId);

      const identityResponse = await deploymentApp.request('/api/v1/me');
      const identity = currentUserSuccessResponseSchema.parse(await identityResponse.json());
      expect(identityResponse.status).toBe(200);
      expect(identity.data).toMatchObject({
        ...currentUser,
        businessWritesAllowed,
      });

      const anonymousResponse = await anonymousApp.request('/api/v1/me');
      const anonymousError = apiErrorResponseSchema.parse(await anonymousResponse.json());
      expect(anonymousResponse.status).toBe(401);
      expect(anonymousError.error.code).toBe('UNAUTHORIZED');
      expect(anonymousResponse.headers.get('X-Request-Id')).toBe(anonymousError.meta.requestId);

      const openApiResponse = await deploymentApp.request('/api/v1/openapi.json');
      expect(openApiResponse.status).toBe(200);
      expect(openApiResponse.headers.get('content-type')).toContain('application/json');

      const scalarResponse = await deploymentApp.request('/reference');
      expect(scalarResponse.status).toBe(200);
      expect(scalarResponse.headers.get('content-type')).toContain('text/html');
      expect(await scalarResponse.text()).toContain('Scalar');
    }
  });

  it('groups documented operations and explains session, origins, and deployment modes', async () => {
    const document = await readOpenApiDocument();
    const operations = Object.values(document.paths).flatMap((path) => Object.values(path));
    const operationIds = operations.map((operation) => operation?.operationId);

    expect(document.info.description).toContain('Better Auth');
    expect(document.info.description).toContain('WEB_ORIGIN');
    expect(document.info.description).toContain('BUSINESS_READ_ONLY');
    expect(new Set(operationIds).size).toBe(operationIds.length);
    expect(operations.every((operation) => operation?.description?.trim())).toBe(true);
    expect(document.tags?.map(({ name }) => name)).toEqual([
      'Health',
      'Identity',
      'Tickets',
      'Agent Management',
      'Conversations',
      'Lifecycle',
      'Analysis',
      'Knowledge',
      'AI Providers',
    ]);
    expect(JSON.stringify(document.components?.securitySchemes ?? {})).not.toContain('bearer');
    expect(document.paths).not.toHaveProperty('/api/auth/sign-in/email');
  });

  it('publishes request and success examples accepted by the shared Zod contracts', async () => {
    const document = await readOpenApiDocument();
    const createTicket = getOperation(document, '/api/v1/tickets', 'post');
    const ticketDetail = getOperation(document, '/api/v1/tickets/{ticketId}', 'get');
    const assignTicket = getOperation(document, '/api/v1/tickets/{ticketId}/assignee', 'patch');
    const updateFields = getOperation(document, '/api/v1/tickets/{ticketId}/fields', 'patch');
    const closeTicket = getOperation(document, '/api/v1/tickets/{ticketId}/close', 'post');

    createTicketRequestSchema.parse(getRequestExample(createTicket, 'createTicket'));
    ticketCreateSuccessResponseSchema.parse(getResponseExample(createTicket, 201, 'createdTicket'));
    const customerDetail = ticketDetailSuccessResponseSchema.parse(
      getResponseExample(ticketDetail, 200, 'customerTicketDetail'),
    );
    const staffDetail = ticketDetailSuccessResponseSchema.parse(
      getResponseExample(ticketDetail, 200, 'staffTicketDetail'),
    );
    expect(customerDetail.data.viewerRole).toBe('customer');
    expect(staffDetail.data.viewerRole).toBe('agent');
    ticketAssigneeUpdateRequestSchema.parse(getRequestExample(assignTicket, 'assignAgent'));
    ticketFieldsUpdateRequestSchema.parse(getRequestExample(updateFields, 'confirmFields'));
    const closed = ticketStateChangeSuccessResponseSchema.parse(
      getResponseExample(closeTicket, 200, 'customerClosedResolvedTicket'),
    );
    expect(closed.data).toMatchObject({ previousStatus: 'resolved', status: 'closed' });
  });

  it('documents the combined ticket list filters and role-restricted filter error', async () => {
    const document = await readOpenApiDocument();
    const listTickets = getOperation(document, '/api/v1/tickets', 'get');

    expect(listTickets.parameters?.map(({ name, in: parameterIn }) => [name, parameterIn])).toEqual(
      expect.arrayContaining([
        ['status', 'query'],
        ['category', 'query'],
        ['priority', 'query'],
        ['assigneeId', 'query'],
        ['search', 'query'],
      ]),
    );
    expect(listTickets.responses).toHaveProperty('400');
    expect(listTickets.responses).toHaveProperty('403');
    expect(listTickets.description).toContain('Counts apply all filters except status');
  });

  it('documents the Admin Agent directory search and status filters', async () => {
    const document = await readOpenApiDocument();
    const agentList = getOperation(document, '/api/v1/agents', 'get');

    expect(agentList.tags).toEqual(['Agent Management']);
    expect(agentList.parameters?.map(({ name, in: parameterIn }) => [name, parameterIn])).toEqual(
      expect.arrayContaining([
        ['search', 'query'],
        ['status', 'query'],
      ]),
    );
    expect(agentList.responses).toHaveProperty('400');
    expect(agentList.responses).toHaveProperty('401');
    expect(agentList.responses).toHaveProperty('403');
    expect(agentList.description).toContain('Agent names and login emails');
  });

  it('publishes applicable errors in the shared envelope, including field issues and request IDs', async () => {
    const document = await readOpenApiDocument();
    const createTicket = getOperation(document, '/api/v1/tickets', 'post');
    const currentUser = getOperation(document, '/api/v1/me', 'get');
    const ticketDetail = getOperation(document, '/api/v1/tickets/{ticketId}', 'get');
    const analysis = getOperation(
      document,
      '/api/v1/tickets/{ticketId}/analysis-submissions',
      'post',
    );
    const updateAssignee = getOperation(document, '/api/v1/tickets/{ticketId}/assignee', 'patch');

    for (const [operation, status, name] of [
      [createTicket, 400, 'invalidSubject'],
      [currentUser, 401, 'missingSession'],
      [createTicket, 403, 'publicReadOnly'],
      [ticketDetail, 404, 'outsideRoleScope'],
      [analysis, 409, 'stateConflict'],
      [updateAssignee, 422, 'invalidAssignee'],
      [analysis, 500, 'unexpectedFailure'],
    ] as const) {
      apiErrorResponseSchema.parse(getResponseExample(operation, status, name));
    }

    const validation = apiErrorResponseSchema.parse(
      getResponseExample(createTicket, 400, 'invalidSubject'),
    );
    expect(validation.error.code).toBe('VALIDATION_ERROR');
    expect(validation.error.issues?.[0]).toMatchObject({
      source: 'json',
      path: ['subject'],
      code: 'too_small',
    });
    expect(validation.meta.requestId).toBeTruthy();
  });
});
