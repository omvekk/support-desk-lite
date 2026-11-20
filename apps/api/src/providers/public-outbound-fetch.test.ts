import type { LookupAddress } from 'node:dns';
import { describe, expect, it, vi } from 'vitest';
import {
  createPublicOutboundFetch,
  NonPublicDestinationError,
  type PublicOutboundTransport,
  type ResolvedAddress,
} from './public-outbound-fetch.js';

type TransportCall = {
  url: URL;
  init: Parameters<PublicOutboundTransport>[1];
};

function createTransport(response: () => Response) {
  const calls: TransportCall[] = [];
  const transport: PublicOutboundTransport = async (url, init) => {
    calls.push({ url, init });
    return response();
  };
  return { calls, transport };
}

function publicLookup(calls: string[] = []) {
  return async (hostname: string) => {
    calls.push(hostname);
    return [{ address: '93.184.216.34', family: 4 }];
  };
}

describe('public outbound fetch guard', () => {
  it('rejects a hostname that resolves to a private address before any request', async () => {
    const { calls, transport } = createTransport(() => new Response('{}'));
    const guardedFetch = createPublicOutboundFetch({
      lookup: async () => [{ address: '10.0.0.5', family: 4 }],
      transport,
    });

    await expect(guardedFetch('https://api.example.com/v1/chat/completions')).rejects.toThrow(
      NonPublicDestinationError,
    );
    expect(calls).toHaveLength(0);
  });

  it('rejects an IPv4-mapped IPv6 address', async () => {
    const guardedFetch = createPublicOutboundFetch({
      lookup: async () => [{ address: '::ffff:127.0.0.1', family: 6 }],
      transport: createTransport(() => new Response('{}')).transport,
    });

    await expect(guardedFetch('https://api.example.com/v1')).rejects.toThrow(
      NonPublicDestinationError,
    );
  });

  it('rejects a response that tries to redirect the outbound request', async () => {
    const { calls, transport } = createTransport(
      () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://127.0.0.1/latest/meta-data' },
        }),
    );
    const guardedFetch = createPublicOutboundFetch({ lookup: publicLookup(), transport });

    await expect(guardedFetch('https://api.example.com/v1')).rejects.toMatchObject({
      name: 'NonPublicDestinationError',
      reason: 'redirect',
    });
    expect(calls).toHaveLength(1);
  });

  it('pins a public IPv6 literal without resolving DNS', async () => {
    const lookedUp: string[] = [];
    const { calls, transport } = createTransport(() => new Response('{}'));
    const guardedFetch = createPublicOutboundFetch({
      lookup: publicLookup(lookedUp),
      transport,
    });

    const response = await guardedFetch('https://[2606:4700:4700::1111]/v1');

    expect(response.status).toBe(200);
    expect(lookedUp).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.hostname).toBe('[2606:4700:4700::1111]');

    const pinnedLookup = calls[0]?.init.lookup;
    if (!pinnedLookup) throw new Error('Expected a pinned lookup');
    const resolved = await new Promise<{
      address: string | LookupAddress[];
      family: number | undefined;
    }>((resolve, reject) => {
      pinnedLookup('[2606:4700:4700::1111]', { all: true, family: 6 }, (error, address, family) => {
        if (error) reject(error);
        else resolve({ address, family });
      });
    });

    expect(resolved.address).toEqual([{ address: '2606:4700:4700::1111', family: 6 }]);
    expect(lookedUp).toEqual([]);
  });

  it.each(['https://[::1]/v1', 'https://[fd12:3456::1]/v1', 'https://[fe80::1]/v1'])(
    'rejects a non-public IPv6 literal %s before resolving or requesting',
    async (url) => {
      const lookedUp: string[] = [];
      const { calls, transport } = createTransport(() => new Response('{}'));
      const guardedFetch = createPublicOutboundFetch({
        lookup: publicLookup(lookedUp),
        transport,
      });

      await expect(guardedFetch(url)).rejects.toMatchObject({
        name: 'NonPublicDestinationError',
        reason: 'non_public_address',
      });
      expect(lookedUp).toEqual([]);
      expect(calls).toEqual([]);
    },
  );

  it('validates the URL before resolving or requesting', async () => {
    const lookedUp: string[] = [];
    const { calls, transport } = createTransport(() => new Response('{}'));
    const guardedFetch = createPublicOutboundFetch({
      lookup: publicLookup(lookedUp),
      transport,
    });

    await expect(guardedFetch('http://api.example.com/v1')).rejects.toMatchObject({
      reason: 'insecure_protocol',
    });
    await expect(guardedFetch('https://127.0.0.1/v1')).rejects.toMatchObject({
      reason: 'non_public_address',
    });
    expect(lookedUp).toHaveLength(0);
    expect(calls).toHaveLength(0);
  });

  it('pins the validated addresses at connect time without re-resolving DNS', async () => {
    const lookedUp: string[] = [];
    const { calls, transport } = createTransport(() => new Response('{}'));
    const guardedFetch = createPublicOutboundFetch({
      lookup: publicLookup(lookedUp),
      transport,
    });

    const response = await guardedFetch('https://api.example.com/v1', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });

    expect(response.status).toBe(200);
    expect(lookedUp).toEqual(['api.example.com']);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.init.method).toBe('POST');
    expect(calls[0]?.init.body).toBe('{}');

    const pinnedLookup = calls[0]?.init.lookup;
    if (!pinnedLookup) throw new Error('Expected a pinned lookup');

    const resolved = await new Promise<{
      address: string | LookupAddress[];
      family: number | undefined;
    }>((resolve, reject) => {
      pinnedLookup('api.example.com', { all: true, family: 0 }, (error, address, family) => {
        if (error) reject(error);
        else resolve({ address, family });
      });
    });

    expect(resolved.address).toEqual([{ address: '93.184.216.34', family: 4 }]);
    expect(lookedUp).toEqual(['api.example.com']);
  });

  it('accepts a Request input and preserves its method, headers, and body', async () => {
    const { calls, transport } = createTransport(() => new Response('{}'));
    const guardedFetch = createPublicOutboundFetch({ lookup: publicLookup(), transport });
    const request = new Request('https://api.example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"model":"example"}',
    });

    await guardedFetch(request);

    const sentBody = calls[0]?.init.body;
    expect(calls[0]?.init.method).toBe('POST');
    expect(new Headers(calls[0]?.init.headers).get('content-type')).toBe('application/json');
    expect(typeof sentBody === 'string' ? sentBody : new TextDecoder().decode(sentBody)).toBe(
      '{"model":"example"}',
    );
  });

  it('passes an abort signal through to the transport', async () => {
    const { calls, transport } = createTransport(() => new Response('{}'));
    const guardedFetch = createPublicOutboundFetch({ lookup: publicLookup(), transport });
    const controller = new AbortController();

    await guardedFetch('https://api.example.com/v1', { signal: controller.signal });

    expect(calls[0]?.init.signal).toBe(controller.signal);
  });

  it('passes the caller abort signal to the DNS lookup', async () => {
    const controller = new AbortController();
    let receivedSignal: AbortSignal | undefined;
    const guardedFetch = createPublicOutboundFetch({
      lookup: async (_hostname, options) => {
        receivedSignal = options?.signal;
        return [{ address: '93.184.216.34', family: 4 }];
      },
      transport: createTransport(() => new Response('{}')).transport,
    });

    await guardedFetch('https://api.example.com/v1', { signal: controller.signal });

    expect(receivedSignal).toBe(controller.signal);
  });

  it('aborts a delayed DNS lookup without calling the transport', async () => {
    let settleLookup: ((addresses: ResolvedAddress[]) => void) | undefined;
    const { calls, transport } = createTransport(() => new Response('{}'));
    const guardedFetch = createPublicOutboundFetch({
      lookup: () =>
        new Promise<ResolvedAddress[]>((resolve) => {
          settleLookup = resolve;
        }),
      transport,
    });
    const startedAt = Date.now();

    await expect(
      guardedFetch('https://api.example.com/v1', { signal: AbortSignal.timeout(20) }),
    ).rejects.toMatchObject({ name: 'TimeoutError' });

    expect(Date.now() - startedAt).toBeLessThan(1_000);
    expect(calls).toHaveLength(0);
    settleLookup?.([]);
  });

  it('does not start DNS when the signal is already aborted', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      const lookup = vi.fn(async () => [{ address: '93.184.216.34', family: 4 }]);
      const { calls, transport } = createTransport(() => new Response('{}'));
      const guardedFetch = createPublicOutboundFetch({ lookup, transport });
      const controller = new AbortController();
      const reason = new Error('cancelled before resolution');
      controller.abort(reason);

      await expect(
        guardedFetch('https://api.example.com/v1', { signal: controller.signal }),
      ).rejects.toBe(reason);

      expect(lookup).not.toHaveBeenCalled();
      expect(calls).toHaveLength(0);
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('does not emit an unhandled rejection when an aborted lookup fails later', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      let rejectLookup: ((reason: unknown) => void) | undefined;
      const { calls, transport } = createTransport(() => new Response('{}'));
      const guardedFetch = createPublicOutboundFetch({
        lookup: () =>
          new Promise<ResolvedAddress[]>((_resolve, reject) => {
            rejectLookup = reject;
          }),
        transport,
      });
      const controller = new AbortController();
      const request = guardedFetch('https://api.example.com/v1', {
        signal: controller.signal,
      });

      await vi.waitFor(() => expect(rejectLookup).toBeTypeOf('function'));
      controller.abort();

      await expect(request).rejects.toMatchObject({ name: 'AbortError' });
      rejectLookup?.(new Error('DNS failed after cancellation'));
      await new Promise((resolve) => setImmediate(resolve));

      expect(calls).toHaveLength(0);
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });
});
