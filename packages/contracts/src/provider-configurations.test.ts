import { describe, expect, it } from 'vitest';
import {
  embeddingRebuildSummarySchema,
  providerConfigurationActivationSchema,
  providerConfigurationCreateRequestSchema,
  providerConfigurationListSchema,
  providerConfigurationSchema,
  providerConfigurationUpdateRequestSchema,
  providerDefaultSchema,
  providerDisplayNameMaxLength,
  providerModelIdMaxLength,
} from './provider-configurations.js';

const id = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
const anotherId = '6ba7b811-9dad-11d1-80b4-00c04fd430c8';
const timestamp = '2026-11-20T08:00:00.000Z';

const configuration = {
  id,
  providerType: 'analysis',
  displayName: 'Primary analysis',
  baseUrl: 'https://api.example.com/v1',
  modelId: 'example-chat-model',
  requestDimensions: false,
  isDefault: true,
  createdAt: timestamp,
  updatedAt: timestamp,
};

describe('provider configuration contracts', () => {
  it('parses independent defaults for both provider types', () => {
    const list = providerConfigurationListSchema.parse({
      items: [configuration],
      defaults: {
        analysis: { providerType: 'analysis', providerConfigurationId: id, updatedAt: timestamp },
        embedding: null,
      },
    });

    expect(list.defaults.analysis?.providerConfigurationId).toBe(id);
    expect(list.defaults.embedding).toBeNull();
  });

  it('rejects credentials or ciphertext in returned configuration metadata', () => {
    expect(
      providerConfigurationSchema.safeParse({ ...configuration, apiKey: 'sk-secret' }).success,
    ).toBe(false);
    expect(
      providerConfigurationSchema.safeParse({ ...configuration, apiKeyEncrypted: 'v1.secret' })
        .success,
    ).toBe(false);
    expect(
      providerConfigurationSchema.safeParse({ ...configuration, isDefault: true, extra: true })
        .success,
    ).toBe(false);
  });

  it('accepts only HTTPS Base URL shapes without credentials, query, or fragment', () => {
    const base = {
      providerType: 'analysis',
      displayName: 'Primary analysis',
      modelId: 'example-chat-model',
      apiKey: 'sk-secret',
    };

    expect(
      providerConfigurationCreateRequestSchema.safeParse({
        ...base,
        baseUrl: 'https://api.example.com/v1/',
      }).success,
    ).toBe(true);
    expect(
      providerConfigurationCreateRequestSchema.safeParse({
        ...base,
        baseUrl: 'https://gateway.example.com/openai/v1',
      }).success,
    ).toBe(true);

    for (const baseUrl of [
      'http://api.example.com/v1',
      'https://user:secret@api.example.com/v1',
      'https://api.example.com/v1?token=secret',
      'https://api.example.com/v1#fragment',
      'not-a-url',
    ]) {
      expect(
        providerConfigurationCreateRequestSchema.safeParse({ ...base, baseUrl }).success,
        baseUrl,
      ).toBe(false);
    }
  });

  it('keeps display name and model limits in one shared contract', () => {
    const base = {
      providerType: 'analysis',
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'sk-secret',
    };

    expect(providerDisplayNameMaxLength).toBe(80);
    expect(providerModelIdMaxLength).toBe(200);
    expect(
      providerConfigurationCreateRequestSchema.safeParse({
        ...base,
        displayName: 'a'.repeat(providerDisplayNameMaxLength),
        modelId: 'm'.repeat(providerModelIdMaxLength),
      }).success,
    ).toBe(true);
    expect(
      providerConfigurationCreateRequestSchema.safeParse({
        ...base,
        displayName: 'a'.repeat(providerDisplayNameMaxLength + 1),
        modelId: 'model',
      }).success,
    ).toBe(false);
    expect(
      providerConfigurationCreateRequestSchema.safeParse({
        ...base,
        displayName: 'Valid name',
        modelId: 'm'.repeat(providerModelIdMaxLength + 1),
      }).success,
    ).toBe(false);
  });

  it('accepts 1024-dimensional requests only for embedding configurations', () => {
    const base = {
      displayName: 'Embedding',
      baseUrl: 'https://api.example.com/v1',
      modelId: 'example-embedding-model',
      apiKey: 'sk-secret',
      requestDimensions: true,
    };

    expect(
      providerConfigurationCreateRequestSchema.safeParse({
        ...base,
        providerType: 'embedding',
      }).success,
    ).toBe(true);
    expect(
      providerConfigurationCreateRequestSchema.safeParse({
        ...base,
        providerType: 'analysis',
      }).success,
    ).toBe(false);
  });

  it('keeps the API key optional on update and documents the Base URL replacement rule', () => {
    expect(providerConfigurationUpdateRequestSchema.shape.apiKey.description).toContain(
      'normalized Base URL is unchanged',
    );
    expect(providerConfigurationUpdateRequestSchema.shape.apiKey.description).toContain(
      'changing the Base URL requires a replacement key',
    );
    expect(
      providerConfigurationUpdateRequestSchema.parse({ displayName: 'Renamed analysis' }),
    ).toEqual({ displayName: 'Renamed analysis' });
    expect(providerConfigurationUpdateRequestSchema.safeParse({}).success).toBe(false);
    expect(
      providerConfigurationUpdateRequestSchema.safeParse({ apiKey: 'sk-replacement' }).success,
    ).toBe(true);
    expect(
      providerConfigurationUpdateRequestSchema.safeParse({
        displayName: 'Renamed',
        providerType: 'embedding',
      }).success,
    ).toBe(false);
    expect(providerConfigurationUpdateRequestSchema.safeParse({ isDefault: true }).success).toBe(
      false,
    );
  });

  it('describes an explicit activation with a change flag for downstream rebuilds', () => {
    const activation = providerConfigurationActivationSchema.parse({
      default: {
        providerType: 'analysis',
        providerConfigurationId: anotherId,
        updatedAt: timestamp,
      },
      changed: true,
      previousProviderConfigurationId: id,
      embeddingRebuild: null,
    });

    expect(activation.changed).toBe(true);
    expect(activation.previousProviderConfigurationId).toBe(id);
    expect(activation.embeddingRebuild).toBeNull();
    expect(
      providerConfigurationActivationSchema.safeParse({
        ...activation,
        default: {
          providerType: 'analysis',
          providerConfigurationId: anotherId,
          updatedAt: timestamp,
        },
        apiKey: 'sk-secret',
      }).success,
    ).toBe(false);
  });

  it('describes rebuild counts without per-article status', () => {
    const summary = embeddingRebuildSummarySchema.parse({
      activationId: id,
      providerConfigurationId: anotherId,
      status: 'rebuilding',
      totalArticles: 3,
      completedArticles: 1,
      failedArticles: 1,
      superseded: false,
      eligibleArticleCount: 4,
      activatedAt: timestamp,
    });
    expect(summary.status).toBe('rebuilding');
    expect(summary.superseded).toBe(false);
    expect(
      embeddingRebuildSummarySchema.safeParse({
        ...summary,
        status: 'unknown',
      }).success,
    ).toBe(false);
    expect(
      embeddingRebuildSummarySchema.safeParse({
        ...summary,
        items: [{ articleId: id, status: 'failed' }],
      }).success,
    ).toBe(false);
    expect(
      embeddingRebuildSummarySchema.safeParse({
        activationId: null,
        providerConfigurationId: null,
        status: 'not_configured',
        totalArticles: 0,
        completedArticles: 0,
        failedArticles: 0,
        superseded: false,
        eligibleArticleCount: 0,
        activatedAt: null,
      }).success,
    ).toBe(true);
  });

  it('keeps default metadata strict and type-addressable', () => {
    expect(
      providerDefaultSchema.safeParse({
        providerType: 'embedding',
        providerConfigurationId: id,
        updatedAt: timestamp,
      }).success,
    ).toBe(true);
    expect(
      providerDefaultSchema.safeParse({
        providerType: 'embedding',
        providerConfigurationId: id,
        updatedAt: timestamp,
        isDefault: true,
      }).success,
    ).toBe(false);
  });
});
