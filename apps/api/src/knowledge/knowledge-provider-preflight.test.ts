import { describe, expect, it } from 'vitest';
import {
  buildKnowledgeProviderPreflight,
  isKnowledgeLiveValidationAuthorized,
  knowledgeLiveValidationEnvFlag,
} from './knowledge-provider-preflight.js';

const embeddingKey = 'embedding-secret-must-not-leak';
const generationKey = 'generation-secret-must-not-leak';
const baseURL = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const model = 'qwen3.7-text-embedding';

const validEnv = {
  QWEN_EMBEDDING_API_KEY: embeddingKey,
  QWEN_EMBEDDING_BASE_URL: baseURL,
  QWEN_EMBEDDING_MODEL: model,
  OPENDESIGN_API_KEY: generationKey,
  OPENDESIGN_API_BASE_URL: 'https://amr-link.open-design.ai/v1',
  OPENDESIGN_MODEL: 'deepseek-v4.1-flash',
};

describe('knowledge provider preflight', () => {
  it('reports endpoint validity without echoing secrets', () => {
    const result = buildKnowledgeProviderPreflight(validEnv, { liveCallsPlanned: 0 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.report.embeddingApiKeyConfigured).toBe(true);
    expect(result.report.generationApiKeyConfigured).toBe(true);
    expect(result.report.retrievalMaxCosineDistance).toBe(0.45);
    expect(JSON.stringify(result.report)).not.toContain(embeddingKey);
    expect(JSON.stringify(result.report)).not.toContain(generationKey);
    expect(JSON.stringify(result.report)).not.toContain(baseURL);
  });

  it('allows preflight when embedding key is absent', () => {
    const result = buildKnowledgeProviderPreflight(
      { ...validEnv, QWEN_EMBEDDING_API_KEY: '' },
      { liveCallsPlanned: 0 },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.embeddingApiKeyConfigured).toBe(false);
  });

  it('rejects invalid OpenDesign endpoint configuration without echoing values', () => {
    const invalid = 'https://evil.example/v1';
    const result = buildKnowledgeProviderPreflight(
      { ...validEnv, OPENDESIGN_API_BASE_URL: invalid },
      { liveCallsPlanned: 0 },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.missingOrInvalid).toContain('OPENDESIGN_API_BASE_URL');
    expect(result.message).not.toContain(invalid);
    expect(result.message).not.toContain(embeddingKey);
  });

  it('requires KNOWLEDGE_LIVE_VALIDATION=1 before live authorization', () => {
    expect(isKnowledgeLiveValidationAuthorized({})).toBe(false);
    expect(isKnowledgeLiveValidationAuthorized({ [knowledgeLiveValidationEnvFlag]: '1' })).toBe(
      true,
    );
    expect(isKnowledgeLiveValidationAuthorized({ [knowledgeLiveValidationEnvFlag]: 'true' })).toBe(
      false,
    );
  });
});
