import type { providerConfiguration } from '@repo/db';
import type { ApiKeyCipher } from '../providers/api-key-cipher.js';
import { createApiKeyCipher, decodeApiKeyEncryptionKey } from '../providers/api-key-cipher.js';
import { demoFixtureUuid } from './demo-fixture-ids.js';

export const demoAnalysisProviderConfigurationId = demoFixtureUuid(
  'ai-assistant/analysis/provider-configuration',
);
export const demoAnalysisProviderDisplayName = 'Demo AI Analysis';
export const demoAnalysisProviderBaseUrl = 'https://analysis.demo.example/v1';
export const demoAnalysisProviderModelId = 'demo-chat-completions';

const demoAnalysisApiKey = 'demo-synthetic-analysis-key';
// Read-only Demo seeding can run without deployment encryption material.
const demoAnalysisFallbackEncryptionKey = Buffer.alloc(32, 29).toString('base64');
const demoAnalysisFallbackCipher = createApiKeyCipher(
  decodeApiKeyEncryptionKey(demoAnalysisFallbackEncryptionKey),
);
const seededAt = new Date(Date.UTC(2026, 9, 15, 8, 0));

export function createDemoAnalysisProviderConfiguration(
  apiKeyCipher: ApiKeyCipher = demoAnalysisFallbackCipher,
): DemoAnalysisProviderConfigurationInsert {
  return {
    id: demoAnalysisProviderConfigurationId,
    providerType: 'analysis',
    displayName: demoAnalysisProviderDisplayName,
    baseUrl: demoAnalysisProviderBaseUrl,
    modelId: demoAnalysisProviderModelId,
    apiKeyEncrypted: apiKeyCipher.encrypt(demoAnalysisApiKey, 'analysis'),
    requestDimensions: false,
    createdAt: seededAt,
    updatedAt: seededAt,
  };
}

type DemoAnalysisProviderConfigurationInsert = typeof providerConfiguration.$inferInsert;
