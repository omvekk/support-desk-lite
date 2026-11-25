import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

type OpenApiOperation = {
  operationId?: string;
  parameters?: Array<{ name: string; in: string; required?: boolean }>;
  responses?: Record<string, { content?: Record<string, unknown>; description?: string }>;
};

type OpenApiDocument = {
  components?: Record<string, unknown>;
  paths: Record<string, Partial<Record<'get' | 'post' | 'patch' | 'delete', OpenApiOperation>>>;
};

const expectedOperations = [
  {
    method: 'get',
    path: '/api/v1/health',
    operationId: 'checkApiHealth',
    statuses: ['200', '400', '500'],
    parameters: ['query:verbose:false'],
  },
  {
    method: 'get',
    path: '/api/v1/me',
    operationId: 'getCurrentUser',
    statuses: ['200', '401', '500'],
    parameters: [],
  },
  {
    method: 'get',
    path: '/api/v1/overview',
    operationId: 'getSupportOverview',
    statuses: ['200', '401', '403', '500'],
    parameters: [],
  },
  {
    method: 'get',
    path: '/api/v1/agents',
    operationId: 'listAgentAccounts',
    statuses: ['200', '400', '401', '403', '500'],
    parameters: ['query:search:false', 'query:status:false'],
  },
  {
    method: 'post',
    path: '/api/v1/agents',
    operationId: 'createAgentAccount',
    statuses: ['201', '400', '401', '403', '409', '500'],
    parameters: [],
  },
  {
    method: 'patch',
    path: '/api/v1/agents/{agentId}',
    operationId: 'updateAgentAccount',
    statuses: ['200', '400', '401', '403', '404', '409', '500', '503'],
    parameters: ['path:agentId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/agents/{agentId}/password',
    operationId: 'resetAgentAccountPassword',
    statuses: ['200', '400', '401', '403', '404', '500', '503'],
    parameters: ['path:agentId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/agents/{agentId}/disable',
    operationId: 'disableAgentAccount',
    statuses: ['200', '401', '403', '404', '500'],
    parameters: ['path:agentId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/agents/{agentId}/enable',
    operationId: 'enableAgentAccount',
    statuses: ['200', '401', '403', '404', '500'],
    parameters: ['path:agentId:true'],
  },
  {
    method: 'get',
    path: '/api/v1/tickets',
    operationId: 'listTickets',
    statuses: ['200', '400', '401', '403', '500'],
    parameters: [
      'query:page:false',
      'query:pageSize:false',
      'query:status:false',
      'query:category:false',
      'query:priority:false',
      'query:assigneeId:false',
      'query:search:false',
    ],
  },
  {
    method: 'post',
    path: '/api/v1/tickets',
    operationId: 'createTicket',
    statuses: ['201', '400', '401', '403', '500'],
    parameters: [],
  },
  {
    method: 'get',
    path: '/api/v1/tickets/{ticketId}',
    operationId: 'getTicketDetail',
    statuses: ['200', '401', '404', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'get',
    path: '/api/v1/tickets/{ticketId}/assignees',
    operationId: 'listAssignableAgents',
    statuses: ['200', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'patch',
    path: '/api/v1/tickets/{ticketId}/assignee',
    operationId: 'updateTicketAssignee',
    statuses: ['200', '400', '401', '403', '404', '409', '422', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'patch',
    path: '/api/v1/tickets/{ticketId}/fields',
    operationId: 'updateTicketFields',
    statuses: ['200', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'get',
    path: '/api/v1/tickets/{ticketId}/messages',
    operationId: 'listTicketMessages',
    statuses: ['200', '400', '401', '404', '500'],
    parameters: [
      'path:ticketId:true',
      'query:limit:false',
      'query:beforeCreatedAt:false',
      'query:beforeId:false',
    ],
  },
  {
    method: 'post',
    path: '/api/v1/tickets/{ticketId}/messages',
    operationId: 'sendPublicReply',
    statuses: ['201', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/tickets/{ticketId}/internal-notes',
    operationId: 'addInternalNote',
    statuses: ['201', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'patch',
    path: '/api/v1/tickets/{ticketId}/status',
    operationId: 'startTicketWork',
    statuses: ['200', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/tickets/{ticketId}/close',
    operationId: 'closeResolvedTicket',
    statuses: ['200', '401', '403', '404', '409', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/tickets/{ticketId}/analysis-submissions',
    operationId: 'resubmitTicketAnalysis',
    statuses: ['201', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:ticketId:true'],
  },
  {
    method: 'get',
    path: '/api/v1/knowledge/categories',
    operationId: 'listKnowledgeCategories',
    statuses: ['200', '401', '403', '500'],
    parameters: [],
  },
  {
    method: 'post',
    path: '/api/v1/knowledge/categories',
    operationId: 'createKnowledgeCategory',
    statuses: ['201', '400', '401', '403', '409', '500'],
    parameters: [],
  },
  {
    method: 'patch',
    path: '/api/v1/knowledge/categories/{categoryId}',
    operationId: 'updateKnowledgeCategory',
    statuses: ['200', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:categoryId:true'],
  },
  {
    method: 'delete',
    path: '/api/v1/knowledge/categories/{categoryId}',
    operationId: 'deleteKnowledgeCategory',
    statuses: ['200', '401', '403', '404', '409', '500'],
    parameters: ['path:categoryId:true'],
  },
  {
    method: 'get',
    path: '/api/v1/knowledge/articles',
    operationId: 'listKnowledgeArticles',
    statuses: ['200', '400', '401', '403', '500'],
    parameters: [
      'query:publicationState:false',
      'query:categoryId:false',
      'query:search:false',
      'query:page:false',
      'query:pageSize:false',
    ],
  },
  {
    method: 'post',
    path: '/api/v1/knowledge/articles',
    operationId: 'createKnowledgeArticle',
    statuses: ['201', '400', '401', '403', '404', '500'],
    parameters: [],
  },
  {
    method: 'get',
    path: '/api/v1/knowledge/articles/{articleId}',
    operationId: 'getKnowledgeArticle',
    statuses: ['200', '401', '403', '404', '500'],
    parameters: ['path:articleId:true', 'query:presentation:false'],
  },
  {
    method: 'post',
    path: '/api/v1/knowledge/articles/{articleId}/publish',
    operationId: 'publishKnowledgeArticle',
    statuses: ['200', '401', '403', '404', '409', '500'],
    parameters: ['path:articleId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/knowledge/articles/{articleId}/archive',
    operationId: 'archiveKnowledgeArticle',
    statuses: ['200', '401', '403', '404', '409', '422', '500'],
    parameters: ['path:articleId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/knowledge/articles/{articleId}/restore',
    operationId: 'restoreKnowledgeArticle',
    statuses: ['200', '401', '403', '404', '409', '422', '500'],
    parameters: ['path:articleId:true'],
  },
  {
    method: 'post',
    path: '/api/v1/knowledge/articles/{articleId}/index-submissions',
    operationId: 'retryKnowledgeArticleIndex',
    statuses: ['200', '401', '403', '404', '409', '422', '500'],
    parameters: ['path:articleId:true'],
  },
  {
    method: 'patch',
    path: '/api/v1/knowledge/articles/{articleId}/draft',
    operationId: 'updateKnowledgeArticleDraft',
    statuses: ['200', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:articleId:true'],
  },
  {
    method: 'get',
    path: '/api/v1/providers',
    operationId: 'listProviderConfigurations',
    statuses: ['200', '401', '403', '500'],
    parameters: [],
  },
  {
    method: 'post',
    path: '/api/v1/providers',
    operationId: 'createProviderConfiguration',
    statuses: ['201', '400', '401', '403', '500'],
    parameters: [],
  },
  {
    method: 'patch',
    path: '/api/v1/providers/{providerConfigurationId}',
    operationId: 'updateProviderConfiguration',
    statuses: ['200', '400', '401', '403', '404', '409', '500'],
    parameters: ['path:providerConfigurationId:true'],
  },
  {
    method: 'get',
    path: '/api/v1/providers/embedding-rebuild',
    operationId: 'getEmbeddingRebuildSummary',
    statuses: ['200', '401', '403', '500'],
    parameters: [],
  },
  {
    method: 'post',
    path: '/api/v1/providers/{providerConfigurationId}/default',
    operationId: 'activateProviderConfiguration',
    statuses: ['200', '401', '403', '404', '422', '500'],
    parameters: ['path:providerConfigurationId:true'],
  },
] as const;

const api = createApp('http://localhost:3000', async () => new Response(null, { status: 404 }));

async function readDocument(): Promise<OpenApiDocument> {
  const response = await api.request('/api/v1/openapi.json');
  expect(response.status).toBe(200);
  return (await response.json()) as OpenApiDocument;
}

function collectReferences(value: unknown, references: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectReferences(item, references);
    return references;
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      if (key === '$ref' && typeof nested === 'string') references.push(nested);
      else collectReferences(nested, references);
    }
  }
  return references;
}

function resolveReference(document: OpenApiDocument, reference: string): boolean {
  if (!reference.startsWith('#/')) return true;
  let current: unknown = document;
  for (const segment of reference.slice(2).split('/')) {
    if (!current || typeof current !== 'object') return false;
    current = (current as Record<string, unknown>)[segment];
    if (current === undefined) return false;
  }
  return true;
}

describe('composed OpenAPI document', () => {
  it('publishes the complete operation inventory exactly once', async () => {
    const document = await readDocument();
    const operations = Object.entries(document.paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, operation]) => ({
        method,
        path,
        operationId: operation.operationId,
        statuses: Object.keys(operation.responses ?? {}).sort(),
        parameters: (operation.parameters ?? []).map(
          ({ name, in: parameterIn, required }) => `${parameterIn}:${name}:${required ?? false}`,
        ),
      })),
    );

    const keyedOperations = Object.fromEntries(
      operations.map((operation) => [`${operation.method} ${operation.path}`, operation]),
    );
    const keyedExpected = Object.fromEntries(
      expectedOperations.map((operation) => [`${operation.method} ${operation.path}`, operation]),
    );

    expect(keyedOperations).toEqual(keyedExpected);
    expect(new Set(operations.map(({ operationId }) => operationId)).size).toBe(operations.length);
    expect(operations).toHaveLength(38);
  });

  it('keeps declared responses and component references resolvable', async () => {
    const document = await readDocument();
    const operations = Object.values(document.paths).flatMap((methods) => Object.values(methods));

    for (const operation of operations) {
      for (const [status, response] of Object.entries(operation.responses ?? {})) {
        expect(response.description?.trim(), `${operation.operationId} ${status}`).toBeTruthy();
        if (status.startsWith('2')) {
          expect(response.content, `${operation.operationId} ${status}`).toHaveProperty(
            'application/json',
          );
        }
      }
    }

    for (const reference of collectReferences(document)) {
      expect(resolveReference(document, reference), reference).toBe(true);
    }
  });

  it('keeps the document and interactive reference entrypoints available', async () => {
    const documentResponse = await api.request('/api/v1/openapi.json');
    const referenceResponse = await api.request('/reference');

    expect(documentResponse.status).toBe(200);
    expect(documentResponse.headers.get('content-type')).toContain('application/json');
    expect(referenceResponse.status).toBe(200);
    expect(referenceResponse.headers.get('content-type')).toContain('text/html');
    expect(await referenceResponse.text()).toContain('Scalar');
  });
});
