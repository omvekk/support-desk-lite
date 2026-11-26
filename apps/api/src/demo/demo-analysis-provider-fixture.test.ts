import { describe, expect, it } from 'vitest';
import { createApiKeyCipher } from '../providers/api-key-cipher.js';
import { createDemoAnalysisProviderConfiguration } from './demo-analysis-provider-fixture.js';

describe('demo analysis provider fixture', () => {
  it('provides one stable analysis sample with synthetic encrypted material', () => {
    const cipher = createApiKeyCipher(Buffer.alloc(32, 23));
    const configuration = createDemoAnalysisProviderConfiguration(cipher);

    expect(configuration).toMatchObject({
      id: 'b3771b79-08b9-4d72-a78e-4f8752abfd8c',
      providerType: 'analysis',
      displayName: 'Demo AI Analysis',
      baseUrl: 'https://analysis.demo.example/v1',
      modelId: 'demo-chat-completions',
      requestDimensions: false,
      createdAt: new Date('2026-10-15T08:00:00.000Z'),
      updatedAt: new Date('2026-10-15T08:00:00.000Z'),
    });
    expect(cipher.decrypt(configuration.apiKeyEncrypted, 'analysis')).toBe(
      'demo-synthetic-analysis-key',
    );
    expect(configuration.apiKeyEncrypted).not.toContain('demo-synthetic-analysis-key');
  });
});
