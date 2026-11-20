import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import {
  apiErrorResponseSchema,
  embeddingRebuildSummarySuccessResponseSchema,
  providerBaseUrlSchema,
  providerConfigurationActivationSuccessResponseSchema,
  providerConfigurationCreateRequestSchema,
  providerConfigurationIdParamsSchema,
  providerConfigurationListSuccessResponseSchema,
  providerConfigurationSuccessResponseSchema,
  providerConfigurationUpdateRequestSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import type { MiddlewareHandler } from 'hono';
import { type CurrentUserResolver, requireActiveUser } from '../auth/identity.js';
import { defineBusinessAbility } from '../authorization/ability.js';
import { readOnlyBusinessWriteResponse } from '../http/business-write.js';
import { type ApiEnv, createdResponse, errorResponse, successResponse } from '../http/responses.js';
import { apiValidationHook } from '../http/validation.js';
import type { KnowledgeIndexQueue } from '../knowledge/enqueue-knowledge-index.js';
import { activateProviderConfiguration } from './activate-provider-configuration.js';
import type { ApiKeyCipher } from './api-key-cipher.js';
import { createProviderConfiguration } from './create-provider-configuration.js';
import { loadEmbeddingRebuildSummary } from './embedding-rebuild-summary.js';
import { listProviderConfigurations } from './list-provider-configurations.js';
import { normalizePublicHttpsBaseUrl, validatePublicHttpsUrl } from './public-https-url.js';
import { updateProviderConfiguration } from './update-provider-configuration.js';

export type ProvidersRouterOptions = {
  database?: DatabaseClient['db'];
  businessWritesAllowed: boolean;
  resolveCurrentUser: CurrentUserResolver;
  apiKeyCipher?: ApiKeyCipher;
  knowledgeIndexQueue?: KnowledgeIndexQueue;
};

function normalizeSubmittedBaseUrl(baseUrl: string): string | undefined {
  const validation = validatePublicHttpsUrl(baseUrl);
  if (!validation.ok) return undefined;
  const normalized = normalizePublicHttpsBaseUrl(validation.url);
  // URL serialization can percent-encode a raw value below the contract limit
  // past it. Validate the value that will actually be stored and returned.
  return providerBaseUrlSchema.safeParse(normalized).success ? normalized : undefined;
}

function providerSettingsDatabase(options: ProvidersRouterOptions): DatabaseClient['db'] {
  if (!options.database) throw new Error('Provider settings require a database connection');
  return options.database;
}

function providerSettingsCipher(options: ProvidersRouterOptions): ApiKeyCipher {
  if (!options.apiKeyCipher) {
    throw new Error('Provider settings require the AI provider encryption key');
  }
  return options.apiKeyCipher;
}

/**
 * Admin-only provider settings. API keys are write-only and never projected
 * into responses. The default pointer is authoritative at the write boundary.
 */
export function createProvidersRouter(options: ProvidersRouterOptions) {
  const router = new OpenAPIHono<ApiEnv>({ defaultHook: apiValidationHook });
  const { resolveCurrentUser } = options;

  const requireWritableBusinessMode: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const restriction = readOnlyBusinessWriteResponse(context, options.businessWritesAllowed);
    if (restriction) return restriction;
    await next();
  };

  const listRoute = createRoute({
    method: 'get',
    path: '/providers',
    operationId: 'listProviderConfigurations',
    tags: ['AI Providers'],
    summary: 'List provider configurations and independent defaults',
    description:
      'Admins receive metadata for both AI Analysis and Vector Processing provider configurations plus the current default for each function. Agent and Customer accounts receive no provider metadata. API keys and ciphertext are never returned.',
    middleware: requireActiveUser(resolveCurrentUser),
    responses: {
      200: {
        content: { 'application/json': { schema: providerConfigurationListSuccessResponseSchema } },
        description: 'Provider configurations and the independent analysis and embedding defaults.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can read provider settings.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  const listApp = router.openapi(listRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('read', 'ProviderConfiguration')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }

    const list = await listProviderConfigurations(providerSettingsDatabase(options));
    return successResponse(context, list, providerConfigurationListSuccessResponseSchema);
  });

  const createRouteDef = createRoute({
    method: 'post',
    path: '/providers',
    operationId: 'createProviderConfiguration',
    tags: ['AI Providers'],
    summary: 'Create an inactive provider configuration',
    description:
      'Admins create an AI Analysis or Vector Processing provider configuration. The API key is write-only, encrypted at rest, and accepted only for a publicly routable HTTPS Base URL. A new configuration stays inactive until explicitly selected as default.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      body: {
        content: { 'application/json': { schema: providerConfigurationCreateRequestSchema } },
        required: true,
      },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: providerConfigurationSuccessResponseSchema } },
        description: 'The inactive provider configuration was created.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The submitted provider fields or Base URL are invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can manage provider settings, or business writes are disabled.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  const createApp = listApp.openapi(createRouteDef, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('create', 'ProviderConfiguration')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    const database = providerSettingsDatabase(options);
    const apiKeyCipher = providerSettingsCipher(options);
    const body = context.req.valid('json');
    const baseUrl = normalizeSubmittedBaseUrl(body.baseUrl);
    if (!baseUrl) {
      return errorResponse(
        context,
        400,
        'VALIDATION_ERROR',
        'Base URL must be a publicly routable HTTPS endpoint',
      );
    }

    const result = await createProviderConfiguration(
      database,
      currentUser,
      { ...body, baseUrl },
      apiKeyCipher,
      options.businessWritesAllowed,
    );
    if (result.status === 'inactive_user') {
      return errorResponse(context, 401, 'UNAUTHORIZED', 'Authentication is required');
    }
    if (result.status === 'read_only') {
      return errorResponse(
        context,
        403,
        'READ_ONLY_MODE',
        'Business writes are disabled in read-only mode',
      );
    }
    return createdResponse(
      context,
      result.configuration,
      providerConfigurationSuccessResponseSchema,
    );
  });

  const updateRouteDef = createRoute({
    method: 'patch',
    path: '/providers/{providerConfigurationId}',
    operationId: 'updateProviderConfiguration',
    tags: ['AI Providers'],
    summary: 'Update an inactive provider configuration',
    description:
      'Admins may edit a configuration only while it is not the current default for its provider type. The write boundary re-reads the locked default, so display name, Base URL, model, dimensions, and replacement keys are all rejected for the current default. Omitting apiKey preserves the stored key only when the normalized Base URL is unchanged; changing it requires a replacement apiKey in the same request.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: {
      params: providerConfigurationIdParamsSchema,
      body: {
        content: { 'application/json': { schema: providerConfigurationUpdateRequestSchema } },
        required: true,
      },
    },
    responses: {
      200: {
        content: { 'application/json': { schema: providerConfigurationSuccessResponseSchema } },
        description: 'The inactive provider configuration was updated.',
      },
      400: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The submitted provider fields or Base URL are invalid.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can manage provider settings, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The provider configuration was not found.',
      },
      409: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The configuration is the current default and must be replaced first.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  const updateApp = createApp.openapi(updateRouteDef, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('update', 'ProviderConfiguration')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    const database = providerSettingsDatabase(options);
    const apiKeyCipher = providerSettingsCipher(options);
    const { providerConfigurationId } = context.req.valid('param');
    const body = context.req.valid('json');

    const baseUrl =
      body.baseUrl === undefined ? undefined : normalizeSubmittedBaseUrl(body.baseUrl);
    if (body.baseUrl !== undefined && !baseUrl) {
      return errorResponse(
        context,
        400,
        'VALIDATION_ERROR',
        'Base URL must be a publicly routable HTTPS endpoint',
      );
    }

    const result = await updateProviderConfiguration(
      database,
      providerConfigurationId,
      currentUser,
      baseUrl === undefined ? body : { ...body, baseUrl },
      apiKeyCipher,
      options.businessWritesAllowed,
    );
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Provider configuration was not found');
    }
    if (result.status === 'inactive_user') {
      return errorResponse(context, 401, 'UNAUTHORIZED', 'Authentication is required');
    }
    if (result.status === 'read_only') {
      return errorResponse(
        context,
        403,
        'READ_ONLY_MODE',
        'Business writes are disabled in read-only mode',
      );
    }
    if (result.status === 'default_locked') {
      return errorResponse(
        context,
        409,
        'CONFLICT',
        'Set another configuration of this type as default before editing the current default',
      );
    }
    if (result.status === 'api_key_required') {
      return errorResponse(
        context,
        400,
        'API_KEY_REQUIRED_FOR_BASE_URL_CHANGE',
        'A replacement API key is required when changing the Base URL',
      );
    }
    if (result.status === 'invalid_dimensions') {
      return errorResponse(
        context,
        400,
        'VALIDATION_ERROR',
        'Only embedding configurations can request 1024 dimensions',
      );
    }
    return successResponse(
      context,
      result.configuration,
      providerConfigurationSuccessResponseSchema,
    );
  });

  const embeddingRebuildRoute = createRoute({
    method: 'get',
    path: '/providers/embedding-rebuild',
    operationId: 'getEmbeddingRebuildSummary',
    tags: ['AI Providers'],
    summary: 'Read the current Embedding rebuild summary',
    description:
      'Admins read aggregate coverage for the active Embedding activation: rebuild status, affected article counts, and the number of published Public articles a new activation would rebuild. Per-article status and retry stay in the Knowledge workflow. Reads remain available in read-only mode.',
    middleware: requireActiveUser(resolveCurrentUser),
    responses: {
      200: {
        content: {
          'application/json': { schema: embeddingRebuildSummarySuccessResponseSchema },
        },
        description: 'The current Embedding rebuild summary.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can read provider settings.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  const embeddingRebuildApp = updateApp.openapi(embeddingRebuildRoute, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('read', 'ProviderConfiguration')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    const summary = await loadEmbeddingRebuildSummary(providerSettingsDatabase(options));
    return successResponse(context, summary, embeddingRebuildSummarySuccessResponseSchema);
  });

  const activateRouteDef = createRoute({
    method: 'post',
    path: '/providers/{providerConfigurationId}/default',
    operationId: 'activateProviderConfiguration',
    tags: ['AI Providers'],
    summary: 'Set a provider configuration as the explicit default',
    description:
      'Admins explicitly select the configuration used by one AI Assistant function. Repeating the current default is idempotent. Activating an Embedding configuration creates a new vector-space activation and rebuilds currently published Public Knowledge in the background; switching back to a previous configuration is a new activation and rebuild. There is no automatic selection or fallback.',
    middleware: [requireActiveUser(resolveCurrentUser), requireWritableBusinessMode],
    request: { params: providerConfigurationIdParamsSchema },
    responses: {
      200: {
        content: {
          'application/json': { schema: providerConfigurationActivationSuccessResponseSchema },
        },
        description: 'The explicit default selection is in effect.',
      },
      401: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Authentication is required or the account is disabled.',
      },
      403: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'Only Admins can select defaults, or business writes are disabled.',
      },
      404: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The provider configuration was not found.',
      },
      422: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description:
          'The provider type is not activatable, or the Embedding configuration cannot be used.',
      },
      500: {
        content: { 'application/json': { schema: apiErrorResponseSchema } },
        description: 'The API could not handle the request.',
      },
    },
  });

  return embeddingRebuildApp.openapi(activateRouteDef, async (context) => {
    const currentUser = context.get('currentUser');
    if (!defineBusinessAbility(currentUser).can('activate', 'ProviderConfiguration')) {
      return errorResponse(context, 403, 'FORBIDDEN', 'Access is forbidden');
    }
    const database = providerSettingsDatabase(options);
    const apiKeyCipher = providerSettingsCipher(options);
    const { providerConfigurationId } = context.req.valid('param');

    const result = await activateProviderConfiguration(
      database,
      providerConfigurationId,
      currentUser,
      {
        businessWritesAllowed: options.businessWritesAllowed,
        supportedProviderTypes: ['analysis', 'embedding'],
        apiKeyCipher,
        ...(options.knowledgeIndexQueue
          ? { knowledgeIndexQueue: options.knowledgeIndexQueue }
          : {}),
      },
    );
    if (result.status === 'not_found') {
      return errorResponse(context, 404, 'NOT_FOUND', 'Provider configuration was not found');
    }
    if (result.status === 'inactive_user') {
      return errorResponse(context, 401, 'UNAUTHORIZED', 'Authentication is required');
    }
    if (result.status === 'read_only') {
      return errorResponse(
        context,
        403,
        'READ_ONLY_MODE',
        'Business writes are disabled in read-only mode',
      );
    }
    if (result.status === 'unsupported_type') {
      return errorResponse(
        context,
        422,
        'UNPROCESSABLE_ENTITY',
        'The provider type is not activatable',
      );
    }
    if (result.status === 'unavailable') {
      return errorResponse(
        context,
        422,
        'UNPROCESSABLE_ENTITY',
        'The provider configuration cannot be activated',
      );
    }

    return successResponse(
      context,
      {
        default: result.default,
        changed: result.changed,
        previousProviderConfigurationId: result.previousProviderConfigurationId,
        embeddingRebuild: result.embeddingRebuild,
      },
      providerConfigurationActivationSuccessResponseSchema,
    );
  });
}
