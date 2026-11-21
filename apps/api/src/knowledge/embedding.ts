import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import {
  APICallError,
  embedMany,
  InvalidResponseDataError,
  JSONParseError,
  TypeValidationError,
} from 'ai';

export const knowledgeEmbeddingDimensions = 1024;
export const knowledgeEmbeddingBatchSize = 20;
export const knowledgeEmbeddingMaxParallelCalls = 2;
export const knowledgeEmbeddingSdkMaxRetries = 0;
export const knowledgeEmbeddingTimeoutMs = 30_000;

export const defaultQwenEmbeddingBaseUrl = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
export const defaultQwenEmbeddingModel = 'qwen3.7-text-embedding';

export type KnowledgeArticleIndexFailure =
  | 'provider_unavailable'
  | 'invalid_response'
  | 'timed_out';

export class KnowledgeEmbeddingError extends Error {
  constructor(readonly failureReason: KnowledgeArticleIndexFailure) {
    super(failureReason);
    this.name = 'KnowledgeEmbeddingError';
  }
}

export type KnowledgeEmbedder = (inputs: string[]) => Promise<number[][]>;

function isInvalidResponseError(error: unknown): boolean {
  if (
    InvalidResponseDataError.isInstance(error) ||
    JSONParseError.isInstance(error) ||
    TypeValidationError.isInstance(error)
  ) {
    return true;
  }

  // The OpenAI-compatible response handler wraps response decoding failures
  // in APICallError with the parse/type error as their cause. HTTP failures
  // keep the same class but must remain provider_unavailable.
  return (
    APICallError.isInstance(error) &&
    (JSONParseError.isInstance(error.cause) || TypeValidationError.isInstance(error.cause))
  );
}

function failureReason(error: unknown): KnowledgeArticleIndexFailure {
  if (error instanceof KnowledgeEmbeddingError) return error.failureReason;
  if (error instanceof Error && /timeout|timed out|abort/i.test(`${error.name} ${error.message}`)) {
    return 'timed_out';
  }
  // The SDK rejects a response whose vectors do not match its numeric schema
  // or expected count before our own validation sees it. That is still an
  // invalid provider response, not an unavailable provider.
  if (isInvalidResponseError(error)) return 'invalid_response';
  return 'provider_unavailable';
}

export function createDeterministicKnowledgeEmbedder(): KnowledgeEmbedder {
  return async (inputs) =>
    inputs.map((input) =>
      Array.from({ length: knowledgeEmbeddingDimensions }, (_, index) => {
        const code = input.charCodeAt(index % Math.max(input.length, 1)) || 0;
        return Math.sin(code + index + input.length) * 0.25;
      }),
    );
}

function isValidKnowledgeVector(vector: unknown): vector is number[] {
  return (
    Array.isArray(vector) &&
    vector.length === knowledgeEmbeddingDimensions &&
    vector.every((value) => typeof value === 'number' && Number.isFinite(value))
  );
}

export function createKnowledgeEmbedder(options: {
  apiKey: string;
  baseURL?: string;
  model?: string;
  requestDimensions?: boolean;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): KnowledgeEmbedder {
  const provider = createOpenAICompatible({
    name: 'qwen-embedding',
    apiKey: options.apiKey,
    baseURL: options.baseURL ?? defaultQwenEmbeddingBaseUrl,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
  const model = options.model ?? defaultQwenEmbeddingModel;
  const requestDimensions = options.requestDimensions ?? false;
  const timeoutMs = options.timeoutMs ?? knowledgeEmbeddingTimeoutMs;

  return async (inputs: string[]) => {
    if (inputs.length === 0) return [];

    const embeddings: number[][] = [];
    try {
      for (
        let offset = 0;
        offset < inputs.length;
        offset += knowledgeEmbeddingBatchSize * knowledgeEmbeddingMaxParallelCalls
      ) {
        const window = inputs.slice(
          offset,
          offset + knowledgeEmbeddingBatchSize * knowledgeEmbeddingMaxParallelCalls,
        );
        const batches: string[][] = [];
        for (let index = 0; index < window.length; index += knowledgeEmbeddingBatchSize) {
          batches.push(window.slice(index, index + knowledgeEmbeddingBatchSize));
        }
        const batchResults = await Promise.all(
          batches.map(async (batch) => {
            const result = await embedMany({
              model: provider.embeddingModel(model),
              values: batch,
              maxRetries: knowledgeEmbeddingSdkMaxRetries,
              abortSignal: AbortSignal.timeout(timeoutMs),
              // The property must be absent, not undefined, when the
              // configuration does not explicitly request 1024 dimensions.
              ...(requestDimensions ? { dimensions: knowledgeEmbeddingDimensions } : {}),
            });
            return result.embeddings;
          }),
        );
        for (const result of batchResults) {
          for (const vector of result) {
            if (!isValidKnowledgeVector(vector)) {
              throw new KnowledgeEmbeddingError('invalid_response');
            }
            embeddings.push(vector);
          }
        }
      }
      if (embeddings.length !== inputs.length) {
        throw new KnowledgeEmbeddingError('invalid_response');
      }
      return embeddings;
    } catch (error) {
      throw new KnowledgeEmbeddingError(failureReason(error));
    }
  };
}
