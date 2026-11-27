import { describe, expect, it } from 'vitest';
import { createPublicOutboundFetch } from '../providers/public-outbound-fetch.js';
import {
  createKnowledgeEmbedder,
  KnowledgeEmbeddingError,
  knowledgeEmbeddingBatchSize,
  knowledgeEmbeddingDimensions,
  knowledgeEmbeddingTimeoutMs,
} from './embedding.js';

type CapturedRequest = {
  url: string;
  body: { model: string; input: string[]; dimensions?: number };
};

function vector(seed = 0): number[] {
  return Array.from(
    { length: knowledgeEmbeddingDimensions },
    (_, index) => Math.sin(seed + index) * 0.1,
  );
}

function createFetch(options: {
  vectors?: (input: string[], index: number) => unknown[];
  status?: number;
  delayMs?: number;
  onRequest?: () => void;
  maxConcurrent?: { value: number; current: number };
}) {
  const calls: CapturedRequest[] = [];

  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = input instanceof Request ? input : new Request(input, init);
    const body = (await request.clone().json()) as CapturedRequest['body'];
    calls.push({ url: request.url, body });
    options.onRequest?.();

    if (options.maxConcurrent) {
      options.maxConcurrent.current += 1;
      options.maxConcurrent.value = Math.max(
        options.maxConcurrent.value,
        options.maxConcurrent.current,
      );
    }
    if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));

    if (options.status && options.status >= 400) {
      if (options.maxConcurrent) options.maxConcurrent.current -= 1;
      return new Response(JSON.stringify({ error: { message: 'provider failed' } }), {
        status: options.status,
        headers: { 'content-type': 'application/json' },
      });
    }

    const embeddings =
      options.vectors?.(body.input, calls.length - 1) ??
      body.input.map((_, index) => vector(index));
    if (options.maxConcurrent) options.maxConcurrent.current -= 1;
    return new Response(
      JSON.stringify({
        object: 'list',
        model: body.model,
        data: embeddings.map((embedding, index) => ({
          object: 'embedding',
          index,
          embedding,
        })),
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  return { calls, fetch: fetchImpl as typeof fetch };
}

function createEmbedder(fetchImpl: typeof fetch, requestDimensions?: boolean, timeoutMs?: number) {
  return createKnowledgeEmbedder({
    apiKey: 'sk-protocol-test',
    baseURL: 'https://embedding.example.test/v1',
    model: 'test-embedding-model',
    ...(requestDimensions === undefined ? {} : { requestDimensions }),
    fetch: fetchImpl,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  });
}

describe('knowledge embedding protocol', () => {
  it('omits the dimensions parameter when the configuration does not request it', async () => {
    const { calls, fetch } = createFetch({});
    const embed = createEmbedder(fetch, false);

    const result = await embed(['hello']);

    expect(result).toHaveLength(1);
    expect(result[0]).toHaveLength(knowledgeEmbeddingDimensions);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('https://embedding.example.test/v1/embeddings');
    expect(calls[0]?.body).not.toHaveProperty('dimensions');
  });

  it('sends dimensions 1024 only when explicitly requested', async () => {
    const { calls, fetch } = createFetch({});
    const embed = createEmbedder(fetch, true);

    await embed(['hello']);

    expect(calls[0]?.body.dimensions).toBe(1024);
  });

  it('batches 45 inputs into 20/20/5 requests', async () => {
    const { calls, fetch } = createFetch({
      vectors: (inputs) => inputs.map((input) => vector(Number(input.slice('input-'.length)))),
    });
    const embed = createEmbedder(fetch, false);

    const result = await embed(Array.from({ length: 45 }, (_, index) => `input-${index}`));

    expect(result).toHaveLength(45);
    expect(calls.map((call) => call.body.input.length)).toEqual([
      knowledgeEmbeddingBatchSize,
      knowledgeEmbeddingBatchSize,
      5,
    ]);
    expect(result).toEqual(Array.from({ length: 45 }, (_, index) => vector(index)));
  });

  it('keeps at most two batch requests in flight', async () => {
    const maxConcurrent = { value: 0, current: 0 };
    const { fetch } = createFetch({ delayMs: 25, maxConcurrent });
    const embed = createEmbedder(fetch, false);

    await embed(Array.from({ length: 40 }, (_, index) => `parallel-${index}`));

    expect(maxConcurrent.value).toBe(2);
  });

  it('classifies a malformed batch before the SDK starts a later batch', async () => {
    const requestedBatches: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      const body = (await request.clone().json()) as CapturedRequest['body'];
      const firstInput = body.input[0];
      requestedBatches.push(firstInput ?? '');

      if (firstInput === 'input-40') {
        return new Response(JSON.stringify({ error: { message: 'provider failed' } }), {
          status: 503,
          headers: { 'content-type': 'application/json' },
        });
      }

      const embeddings = body.input.map(() => vector());
      if (firstInput === 'input-0') embeddings[0] = Array.from({ length: 512 }, () => 0);

      return new Response(
        JSON.stringify({
          object: 'list',
          model: body.model,
          data: embeddings.map((embedding, index) => ({
            object: 'embedding',
            index,
            embedding,
          })),
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch;
    const embed = createEmbedder(fetchImpl, false);

    const outcome = await embed(Array.from({ length: 45 }, (_, index) => `input-${index}`)).then(
      () => ({ failureReason: 'none', requestedBatches }),
      (error: unknown) => ({
        failureReason: error instanceof KnowledgeEmbeddingError ? error.failureReason : 'unknown',
        requestedBatches,
      }),
    );

    expect(outcome).toEqual({
      failureReason: 'invalid_response',
      requestedBatches: ['input-0', 'input-20'],
    });
  });

  it('does not retry a failed provider call in the SDK', async () => {
    const { calls, fetch } = createFetch({ status: 503 });
    const embed = createEmbedder(fetch, false);

    await expect(embed(['hello'])).rejects.toMatchObject({
      name: 'KnowledgeEmbeddingError',
      failureReason: 'provider_unavailable',
    });
    expect(calls).toHaveLength(1);
  });

  it('classifies an aborted call as timed out', async () => {
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation timed out.', 'TimeoutError'));
        });
      })) as typeof fetch;
    const embed = createEmbedder(fetchImpl, false, 20);

    await expect(embed(['hello'])).rejects.toMatchObject({
      name: 'KnowledgeEmbeddingError',
      failureReason: 'timed_out',
    });
  });

  it('includes delayed DNS resolution in the provider timeout', async () => {
    let transportCalled = false;
    const guardedFetch = createPublicOutboundFetch({
      lookup: () => new Promise(() => {}),
      transport: async () => {
        transportCalled = true;
        return new Response('{}');
      },
    });
    const embed = createKnowledgeEmbedder({
      apiKey: 'sk-protocol-test',
      baseURL: 'https://embedding.example.test/v1',
      model: 'test-embedding-model',
      fetch: guardedFetch,
      timeoutMs: 20,
    });

    await expect(embed(['hello'])).rejects.toMatchObject({
      name: 'KnowledgeEmbeddingError',
      failureReason: 'timed_out',
    });
    expect(transportCalled).toBe(false);
  });

  it('uses the production timeout by default', () => {
    expect(knowledgeEmbeddingTimeoutMs).toBe(30_000);
  });

  it.each([
    ['wrong dimensions', () => [Array.from({ length: 512 }, () => 0)]],
    ['NaN value', () => [Array.from({ length: 1024 }, () => Number.NaN)]],
    ['infinite value', () => [Array.from({ length: 1024 }, () => Number.POSITIVE_INFINITY)]],
    ['null value', () => [Array.from({ length: 1024 }, () => null)]],
    ['string value', () => [Array.from({ length: 1024 }, () => '0')]],
    ['missing vector', () => []],
  ])('rejects %s as invalid_response', async (_label, vectors) => {
    const { fetch } = createFetch({ vectors: () => vectors() });
    const embed = createEmbedder(fetch, false);

    await expect(embed(['hello'])).rejects.toBeInstanceOf(KnowledgeEmbeddingError);
    await expect(embed(['hello'])).rejects.toMatchObject({ failureReason: 'invalid_response' });
  });

  it.each([
    ['malformed JSON', 'not-json'],
    ['schema mismatch', JSON.stringify({ data: [{ embedding: 'not-a-vector' }] })],
  ])('classifies an SDK %s response as invalid_response', async (_label, body) => {
    const fetchImpl = (async () =>
      new Response(body, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;
    const embed = createEmbedder(fetchImpl, false);

    await expect(embed(['hello'])).rejects.toMatchObject({
      failureReason: 'invalid_response',
    });
  });

  it('does not classify an arbitrary provider error by matching its message text', async () => {
    const fetchImpl = (async () => {
      throw new Error('Expected 1 embeddings, but received 0.');
    }) as typeof fetch;
    const embed = createEmbedder(fetchImpl, false);

    await expect(embed(['hello'])).rejects.toMatchObject({
      failureReason: 'provider_unavailable',
    });
  });

  it('returns an empty array for empty input without calling the provider', async () => {
    const { calls, fetch } = createFetch({});
    const embed = createEmbedder(fetch, false);

    await expect(embed([])).resolves.toEqual([]);
    expect(calls).toHaveLength(0);
  });
});
