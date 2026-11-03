import { describe, expect, it, vi } from 'vitest';
import {
  createTicketAnalyzer,
  ticketAnalysisOutputSchema,
  ticketAnalysisTimeoutMs,
} from './analyzer.js';

const expected = {
  category: 'technical',
  priority: 'high',
  summary: 'The export fails for selected dates.',
  suggestedReply: 'We are investigating the date filtered export failure.',
};

function completion(content: string, finishReason = 'stop') {
  return Response.json({
    id: 'chatcmpl-test',
    object: 'chat.completion',
    created: 1_799_999_999,
    model: 'deepseek-flash',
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
    thinking?: { type: string };
  };
}

describe('DeepSeek ticket analyzer', () => {
  it('uses one structured DeepSeek request with only the original ticket content', async () => {
    let body: ReturnType<typeof requestBody> | undefined;
    const fetchMock: typeof fetch = async (_input, init) => {
      body = requestBody(init);
      return completion(JSON.stringify(expected));
    };
    const analyze = createTicketAnalyzer({
      apiKey: 'test-key',
      fetch: fetchMock,
    });

    await expect(
      analyze({
        subject: '导出筛选后失败',
        description: '点击日期筛选后导出失败，API 返回 504。',
      }),
    ).resolves.toEqual(expected);

    expect(body?.model).toBe('deepseek-flash');
    expect(body?.thinking).toEqual({ type: 'disabled' });
    expect(body?.response_format?.type).toMatch(/^json/);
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
      const analyze = createTicketAnalyzer({ apiKey: 'test-key', fetch: fetchMock });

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
    const analyze = createTicketAnalyzer({ apiKey: 'test-key', fetch: fetchMock });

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
    const analyze = createTicketAnalyzer({ apiKey: 'test-key', fetch: fetchMock });

    await expect(
      analyze({ subject: 'Export does not work', description: 'The filtered export fails today.' }),
    ).rejects.toMatchObject({ failureReason: 'timed_out' });
  });

  it('requires exactly four nonblank validated fields', () => {
    expect(ticketAnalysisTimeoutMs).toBe(30_000);
    expect(ticketAnalysisOutputSchema.parse(expected)).toEqual(expected);
    expect(() => ticketAnalysisOutputSchema.parse({ ...expected, suggestedReply: '  ' })).toThrow();
    expect(() =>
      ticketAnalysisOutputSchema.parse({ ...expected, debug: 'provider output' }),
    ).toThrow();
  });
});
