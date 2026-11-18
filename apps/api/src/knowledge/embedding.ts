import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { embedMany } from 'ai';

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

function failureReason(error: unknown): KnowledgeArticleIndexFailure {
  if (error instanceof KnowledgeEmbeddingError) return error.failureReason;
  if (error instanceof Error && /timeout|timed out|abort/i.test(`${error.name} ${error.message}`)) {
    return 'timed_out';
  }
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

export function createKnowledgeEmbedder(options: {
  apiKey: string;
  baseURL?: string;
  model?: string;
  fetch?: typeof fetch;
}): KnowledgeEmbedder {
  const provider = createOpenAICompatible({
    name: 'qwen-embedding',
    apiKey: options.apiKey,
    baseURL: options.baseURL ?? defaultQwenEmbeddingBaseUrl,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
  const model = options.model ?? defaultQwenEmbeddingModel;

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
              abortSignal: AbortSignal.timeout(knowledgeEmbeddingTimeoutMs),
            });
            return result.embeddings;
          }),
        );
        for (const result of batchResults) {
          for (const vector of result) {
            if (!Array.isArray(vector) || vector.length !== knowledgeEmbeddingDimensions) {
              throw new KnowledgeEmbeddingError('invalid_response');
            }
            embeddings.push(vector);
          }
        }
      }
      return embeddings;
    } catch (error) {
      throw new KnowledgeEmbeddingError(failureReason(error));
    }
  };
}
