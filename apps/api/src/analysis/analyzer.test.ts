import { describe, expect, it, vi } from 'vitest';
import {
  createTicketAnalyzer,
  createTicketBasicAnalyzer,
  createTicketReplyAnalyzer,
  ticketAnalysisOutputSchema,
  ticketBasicAnalysisOutputSchema,
  ticketReplyAnalysisOutputSchema,
  ticketAnalysisTimeoutMs,
} from './analyzer.js';

const expected = {
  category: 'technical',
  priority: 'high',
  summary: 'The export fails for selected dates.',
  suggestedReply: 'We are investigating the date filtered export failure.',
};
const basicOnly = {
  category: 'technical',
  priority: 'high',
  summary: 'The export fails for selected dates.',
};
const baseURL = 'https://amr-link.open-design.ai/v1';
const model = 'deepseek-v4.1-flash';

function completion(content: string, finishReason = 'stop') {
  return Response.json({
    id: 'chatcmpl-test',
    object: 'chat.completion',
    created: 1_799_999_999,
    model,
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content },
        finish_reason: finishReason,
      },
    ],
    usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 },
  });
}

function requestBody(init: RequestInit | undefined) {
  if (typeof init?.body !== 'string') throw new Error('AI request did not include a JSON body');
  return JSON.parse(init.body) as {
    model: string;
    messages: Array<{ role: string; content: string }>;
    response_format?: { type: string };
  };
}

describe('ticket analyzer', () => {
  it('uses the configured OpenDesign endpoint and model for one structured request', async () => {
    let body: ReturnType<typeof requestBody> | undefined;
    let requestUrl: string | undefined;
    let authorization: string | null = null;
    const fetchMock: typeof fetch = async (input, init) => {
      requestUrl = input instanceof Request ? input.url : input.toString();
      authorization = new Headers(init?.headers).get('Authorization');
      body = requestBody(init);
      return completion(JSON.stringify(expected));
    };
    const analyze = createTicketAnalyzer({
      apiKey: 'test-key',
      baseURL,
      model,
      fetch: fetchMock,
    });

    await expect(
      analyze({
        subject: '导出筛选后失败',
        description: '点击日期筛选后导出失败，API 返回 504。',
      }),
    ).resolves.toEqual(expected);

    expect(requestUrl).toBe(`${baseURL}/chat/completions`);
    expect(authorization).toBe('Bearer test-key');
    expect(body?.model).toBe(model);
    expect(body).not.toHaveProperty('thinking');
    expect(body?.response_format?.type).toBe('json_object');
    expect(body?.messages.filter((message) => message.role === 'user')).toEqual([
      {
        role: 'user',
        content:
          'Original subject:\n导出筛选后失败\n\nOriginal initial description:\n点击日期筛选后导出失败，API 返回 504。',
      },
    ]);
    const systemMessages = body?.messages
      .filter((message) => message.role === 'system')
      .map((message) => message.content)
      .join('\n');
    expect(systemMessages).toContain('explicit reply-language request');
    expect(systemMessages).toContain('Example: {"category"');
  });

  it('validates three-field basic output separately from grounded reply output', async () => {
    let call = 0;
    const fetchMock: typeof fetch = async () => {
      call += 1;
      if (call === 1) return completion(JSON.stringify(basicOnly));
      return completion(
        JSON.stringify({ outcome: 'supported', suggestedReply: expected.suggestedReply }),
      );
    };
    const analyzeBasic = createTicketBasicAnalyzer({
      apiKey: 'test-key',
      baseURL,
      model,
      fetch: fetchMock,
    });
    const analyzeReply = createTicketReplyAnalyzer({
      apiKey: 'test-key',
      baseURL,
      model,
      fetch: fetchMock,
    });

    await expect(
      analyzeBasic({
        subject: 'Export does not work',
        description: 'The filtered export fails today.',
      }),
    ).resolves.toEqual(basicOnly);
    await expect(
      analyzeReply({
        ticket: {
          subject: 'Export does not work',
          description: 'The filtered export fails today.',
        },
        chunks: [{ content: 'Help text', sectionContext: 'Help', distance: 0 }],
      }),
    ).resolves.toEqual({
      outcome: 'supported',
      suggestedReply: expected.suggestedReply,
    });
    expect(call).toBe(2);
  });

  it.each([
    ['blank output', '   '],
    ['truncated JSON', '{"category":"technical","priority":"high"'],
    ['invalid enum', JSON.stringify({ ...expected, category: 'urgent' })],
    ['missing field', JSON.stringify({ category: 'technical', priority: 'high' })],
    ['extra field', JSON.stringify({ ...expected, language: 'en' })],
    ['truncated provider finish reason', JSON.stringify(expected), 'length'],
  ])(
    'rejects %s without producing a partial result',
    async (_label, content, finishReason = 'stop') => {
      const fetchMock: typeof fetch = async () => completion(content, finishReason);
      const analyze = createTicketAnalyzer({
        apiKey: 'test-key',
        baseURL,
        model,
        fetch: fetchMock,
      });

      await expect(
        analyze({
          subject: 'Export does not work',
          description: 'The filtered export fails today.',
        }),
      ).rejects.toMatchObject({ failureReason: 'invalid_response' });
    },
  );

  it('does not retry provider failures in the SDK', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({ error: { message: 'private provider diagnostic' } }, { status: 503 }),
    );
    const analyze = createTicketAnalyzer({ apiKey: 'test-key', baseURL, model, fetch: fetchMock });

    let failure: unknown;
    try {
      await analyze({
        subject: 'Export does not work',
        description: 'The filtered export fails today.',
      });
    } catch (error) {
      failure = error;
    }
    expect(failure).toMatchObject({ failureReason: 'provider_unavailable' });
    expect(String(failure)).not.toContain('private provider diagnostic');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('classifies an aborted provider fetch as a sanitized timeout', async () => {
    const fetchMock: typeof fetch = async () => {
      throw new DOMException('request timed out', 'TimeoutError');
    };
    const analyze = createTicketAnalyzer({ apiKey: 'test-key', baseURL, model, fetch: fetchMock });

    await expect(
      analyze({ subject: 'Export does not work', description: 'The filtered export fails today.' }),
    ).rejects.toMatchObject({ failureReason: 'timed_out' });
  });

  it('requires exactly four nonblank validated fields in legacy mode', () => {
    expect(ticketAnalysisTimeoutMs).toBe(30_000);
    expect(ticketAnalysisOutputSchema.parse(expected)).toEqual(expected);
    expect(ticketBasicAnalysisOutputSchema.parse(basicOnly)).toEqual(basicOnly);
    expect(
      ticketReplyAnalysisOutputSchema.parse({
        outcome: 'supported',
        suggestedReply: expected.suggestedReply,
      }),
    ).toEqual({ outcome: 'supported', suggestedReply: expected.suggestedReply });
    expect(() => ticketAnalysisOutputSchema.parse({ ...expected, suggestedReply: '  ' })).toThrow();
    expect(() =>
      ticketAnalysisOutputSchema.parse({ ...expected, debug: 'provider output' }),
    ).toThrow();
  });
});
