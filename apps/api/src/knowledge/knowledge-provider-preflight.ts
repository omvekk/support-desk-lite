import { z } from 'zod';
import {
  knowledgeEmbeddingBatchSize,
  knowledgeEmbeddingDimensions,
  knowledgeEmbeddingMaxParallelCalls,
  knowledgeEmbeddingSdkMaxRetries,
  knowledgeEmbeddingTimeoutMs,
} from './embedding.js';
import {
  opendesignEndpointEnvSchema,
  qwenEmbeddingEndpointEnvSchema,
} from '../config/worker-env.js';
import {
  publicKnowledgeRetrievalMaxCosineDistance,
  publicKnowledgeRetrievalMaxResults,
} from './retrieve-public-knowledge-chunks.js';
import {
  knowledgeValidationDocuments,
  knowledgeValidationScenarios,
} from './knowledge-validation-corpus.js';
import { ticketAnalysisSdkMaxRetries, ticketAnalysisTimeoutMs } from '../analysis/analyzer.js';

export const knowledgeLiveValidationEnvFlag = 'KNOWLEDGE_LIVE_VALIDATION';

export type KnowledgeProviderPreflightReport = {
  event: 'preflight';
  embeddingProvider: 'Alibaba Cloud Beijing qwen Embedding (OpenAI-compatible)';
  generationProvider: 'OpenDesign Cloud Chat Completions API';
  generationModelFamily: 'DeepSeek V4.1 Flash';
  configuredValues: string[];
  embeddingApiKeyConfigured: boolean;
  generationApiKeyConfigured: boolean;
  liveAuthorizationRequired: typeof knowledgeLiveValidationEnvFlag;
  liveCallsPlanned: number;
  fictionalDocuments: number;
  fictionalScenarios: number;
  embeddingDimensions: number;
  embeddingBatchSize: number;
  embeddingMaxParallelCalls: number;
  embeddingSdkMaxRetries: number;
  embeddingTimeoutMs: number;
  retrievalMaxResults: number;
  retrievalMaxCosineDistance: number;
  generationTimeoutMs: number;
  generationSdkMaxRetries: number;
  replyOutputContract: ['outcome', 'suggestedReply?'];
};

export type KnowledgeProviderPreflightFailure = {
  ok: false;
  missingOrInvalid: string[];
  message: string;
};

export type KnowledgeProviderPreflightSuccess = {
  ok: true;
  embeddingEndpoint: z.infer<typeof qwenEmbeddingEndpointEnvSchema>;
  generationEndpoint: z.infer<typeof opendesignEndpointEnvSchema>;
  embeddingApiKeyConfigured: boolean;
  generationApiKeyConfigured: boolean;
  report: KnowledgeProviderPreflightReport;
};

export type KnowledgeProviderPreflightResult =
  | KnowledgeProviderPreflightFailure
  | KnowledgeProviderPreflightSuccess;

export function isKnowledgeLiveValidationAuthorized(
  env: Record<string, string | undefined>,
): boolean {
  return env[knowledgeLiveValidationEnvFlag] === '1';
}

function collectIssueNames(issues: z.ZodIssue[]): string[] {
  return [...new Set(issues.map((issue) => String(issue.path[0] ?? '')).filter(Boolean))];
}

export function buildKnowledgeProviderPreflight(
  env: Record<string, string | undefined>,
  options: { liveCallsPlanned: number },
): KnowledgeProviderPreflightResult {
  const embeddingEndpoint = qwenEmbeddingEndpointEnvSchema.safeParse(env);
  const generationEndpoint = opendesignEndpointEnvSchema.safeParse(env);
  const missingOrInvalid = [
    ...collectIssueNames(embeddingEndpoint.success ? [] : embeddingEndpoint.error.issues),
    ...collectIssueNames(generationEndpoint.success ? [] : generationEndpoint.error.issues),
  ];

  if (missingOrInvalid.length > 0) {
    return {
      ok: false,
      missingOrInvalid,
      message:
        `Set or correct ${missingOrInvalid.join(', ')} in apps/api/.env.local or the server process environment. No provider request was sent.`,
    };
  }
  if (!embeddingEndpoint.success || !generationEndpoint.success) {
    return {
      ok: false,
      missingOrInvalid,
      message:
        'Knowledge provider configuration could not be validated. No provider request was sent.',
    };
  }

  const embeddingApiKeyConfigured = Boolean(env.QWEN_EMBEDDING_API_KEY?.trim());
  const generationApiKeyConfigured = Boolean(env.OPENDESIGN_API_KEY?.trim());

  return {
    ok: true,
    embeddingEndpoint: embeddingEndpoint.data,
    generationEndpoint: generationEndpoint.data,
    embeddingApiKeyConfigured,
    generationApiKeyConfigured,
    report: {
      event: 'preflight',
      embeddingProvider: 'Alibaba Cloud Beijing qwen Embedding (OpenAI-compatible)',
      generationProvider: 'OpenDesign Cloud Chat Completions API',
      generationModelFamily: 'DeepSeek V4.1 Flash',
      configuredValues: [
        'QWEN_EMBEDDING_API_KEY',
        'QWEN_EMBEDDING_BASE_URL',
        'QWEN_EMBEDDING_MODEL',
        'OPENDESIGN_API_KEY',
        'OPENDESIGN_API_BASE_URL',
        'OPENDESIGN_MODEL',
      ],
      embeddingApiKeyConfigured,
      generationApiKeyConfigured,
      liveAuthorizationRequired: knowledgeLiveValidationEnvFlag,
      liveCallsPlanned: options.liveCallsPlanned,
      fictionalDocuments: knowledgeValidationDocuments.length,
      fictionalScenarios: knowledgeValidationScenarios.length,
      embeddingDimensions: knowledgeEmbeddingDimensions,
      embeddingBatchSize: knowledgeEmbeddingBatchSize,
      embeddingMaxParallelCalls: knowledgeEmbeddingMaxParallelCalls,
      embeddingSdkMaxRetries: knowledgeEmbeddingSdkMaxRetries,
      embeddingTimeoutMs: knowledgeEmbeddingTimeoutMs,
      retrievalMaxResults: publicKnowledgeRetrievalMaxResults,
      retrievalMaxCosineDistance: publicKnowledgeRetrievalMaxCosineDistance,
      generationTimeoutMs: ticketAnalysisTimeoutMs,
      generationSdkMaxRetries: ticketAnalysisSdkMaxRetries,
      replyOutputContract: ['outcome', 'suggestedReply?'],
    },
  };
}
