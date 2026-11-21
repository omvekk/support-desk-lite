import { promises as dns } from 'node:dns';
import { request as httpsRequest } from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import { isPublicIpAddress, validatePublicHttpsUrl } from './public-https-url.js';

export type ResolvedAddress = { address: string; family: number };
export type PublicOutboundLookup = (
  hostname: string,
  options?: { signal?: AbortSignal },
) => Promise<readonly ResolvedAddress[]>;

export type PublicOutboundRequestInit = {
  method?: string;
  headers?: HeadersInit;
  body?: string | Uint8Array;
  signal?: AbortSignal;
};

export type PublicOutboundTransport = (
  url: URL,
  init: PublicOutboundRequestInit & { lookup: LookupFunction },
) => Promise<Response>;

export type PublicOutboundFetchOptions = {
  lookup?: PublicOutboundLookup;
  transport?: PublicOutboundTransport;
};

export type PublicOutboundFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export type NonPublicDestinationReason =
  | 'invalid_url'
  | 'insecure_protocol'
  | 'credentials'
  | 'query_or_fragment'
  | 'localhost'
  | 'non_public_host'
  | 'non_public_address'
  | 'resolution'
  | 'redirect';

export class NonPublicDestinationError extends Error {
  constructor(readonly reason: NonPublicDestinationReason) {
    super('Outbound provider destination is not a public HTTPS endpoint');
    this.name = 'NonPublicDestinationError';
  }
}

async function defaultLookup(hostname: string): Promise<readonly ResolvedAddress[]> {
  return dns.lookup(hostname, { all: true, verbatim: true });
}

function abortReason(signal: AbortSignal): Error {
  return signal.reason instanceof Error
    ? signal.reason
    : new DOMException('The operation was aborted.', 'AbortError');
}

/**
 * Races DNS resolution with the caller's timeout/abort signal. `dns.lookup`
 * has no signal support, so lookup time must be bounded explicitly; otherwise
 * provider timeouts would start only after resolution.
 */
function raceWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    // The caller already opted out before the race began; handle any late
    // rejection so a still-running source cannot surface as unhandled.
    promise.catch(() => undefined);
    return Promise.reject(abortReason(signal));
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      // Abort wins the race, but the source promise may still reject later.
      promise.catch(() => undefined);
      reject(abortReason(signal));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

function toNodeHeaders(headers: HeadersInit | undefined): Record<string, string> {
  if (!headers) return {};
  if (headers instanceof Headers) return Object.fromEntries(headers.entries());
  if (Array.isArray(headers)) return Object.fromEntries(headers);
  return Object.fromEntries(Object.entries(headers));
}

function normalizeBody(body: RequestInit['body'] | undefined): string | Uint8Array | undefined {
  if (body === undefined || body === null) return undefined;
  if (typeof body === 'string') return body;
  if (body instanceof URLSearchParams) return body.toString();
  if (body instanceof ArrayBuffer) return new Uint8Array(body);
  if (ArrayBuffer.isView(body)) {
    return new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
  }
  throw new TypeError('Public outbound fetch supports string, URLSearchParams, and binary bodies');
}

const httpsTransport: PublicOutboundTransport = (url, init) =>
  new Promise((resolve, reject) => {
    const request = httpsRequest(
      url,
      {
        method: init.method ?? 'GET',
        headers: toNodeHeaders(init.headers),
        lookup: init.lookup,
        ...(init.signal ? { signal: init.signal } : {}),
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('error', reject);
        response.on('end', () => {
          const status = response.statusCode ?? 502;
          const headers = new Headers();
          for (const [name, value] of Object.entries(response.headers)) {
            if (value === undefined) continue;
            if (Array.isArray(value)) {
              for (const item of value) headers.append(name, item);
            } else {
              headers.set(name, value);
            }
          }

          const hasBody = status !== 204 && status !== 304 && !(status >= 100 && status < 200);
          resolve(
            new Response(hasBody ? Buffer.concat(chunks) : null, {
              status,
              ...(response.statusMessage ? { statusText: response.statusMessage } : {}),
              headers,
            }),
          );
        });
      },
    );

    request.on('error', reject);
    if (init.body !== undefined) request.write(init.body);
    request.end();
  });

/**
 * Resolves every address for the hostname and rejects the destination if any
 * address is non-public. Returning the complete set keeps the decision with
 * the caller so the same values can be pinned into the connection lookup.
 */
export async function resolvePublicAddresses(
  hostname: string,
  lookup: PublicOutboundLookup,
  signal?: AbortSignal,
): Promise<ResolvedAddress[]> {
  // Do not start DNS for a request that was already cancelled. `raceWithSignal`
  // alone would still invoke lookup before rejecting.
  if (signal?.aborted) throw abortReason(signal);

  let addresses: readonly ResolvedAddress[];
  try {
    addresses = await raceWithSignal(lookup(hostname, signal ? { signal } : undefined), signal);
  } catch {
    if (signal?.aborted) throw abortReason(signal);
    throw new NonPublicDestinationError('resolution');
  }

  if (addresses.length === 0) throw new NonPublicDestinationError('resolution');
  for (const address of addresses) {
    if (!isPublicIpAddress(address.address)) {
      throw new NonPublicDestinationError('non_public_address');
    }
  }

  return addresses.map(({ address, family }) => ({ address, family }));
}

function unbracketIpv6(hostname: string): string {
  return hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
}

/**
 * Resolves a public outbound hostname. IP literals bypass DNS entirely and are
 * validated directly; `URL.hostname` keeps IPv6 literals bracketed, so the
 * brackets are stripped before classification and pinning.
 */
export async function resolvePublicDestination(
  hostname: string,
  lookup: PublicOutboundLookup,
  signal?: AbortSignal,
): Promise<ResolvedAddress[]> {
  const literal = unbracketIpv6(hostname);
  const family = isIP(literal);
  if (family !== 0) {
    if (!isPublicIpAddress(literal)) throw new NonPublicDestinationError('non_public_address');
    return [{ address: literal, family }];
  }
  return resolvePublicAddresses(hostname, lookup, signal);
}

/**
 * Builds a connection lookup that only returns validated addresses. Node uses
 * this at connect time, so a DNS answer cannot change after validation.
 */
export function createPinnedLookup(addresses: readonly ResolvedAddress[]): LookupFunction {
  if (addresses.length === 0) throw new Error('Pinned outbound lookup requires an address');

  return (_hostname, options, callback) => {
    const selected =
      options.family === 4 || options.family === 6
        ? addresses.filter((address) => address.family === options.family)
        : addresses;
    if (selected.length === 0) {
      callback(new Error('No pinned address for the requested family'), []);
      return;
    }

    if (options.all) {
      callback(
        null,
        selected.map(({ address, family }) => ({ address, family })),
      );
      return;
    }

    const [first] = selected;
    if (!first) {
      callback(new Error('No pinned address for the requested family'), []);
      return;
    }
    callback(null, first.address, first.family);
  };
}

/**
 * Creates a fetch-compatible guard for Worker outbound provider calls. It
 * validates the URL, rejects any DNS answer that is not public, pins the
 * validated address at connect time, and refuses redirects.
 */
export function createPublicOutboundFetch(
  options: PublicOutboundFetchOptions = {},
): PublicOutboundFetch {
  const lookup = options.lookup ?? defaultLookup;
  const transport = options.transport ?? httpsTransport;

  return async (input, init = {}) => {
    const request = input instanceof Request ? input : undefined;
    const rawUrl =
      input instanceof Request ? input.url : input instanceof URL ? input.toString() : input;
    const validation = validatePublicHttpsUrl(rawUrl);
    if (!validation.ok) throw new NonPublicDestinationError(validation.reason);

    const signal = init.signal ?? request?.signal;
    const addresses = await resolvePublicDestination(validation.url.hostname, lookup, signal);
    const pinnedLookup = createPinnedLookup(addresses);
    const method = init.method ?? request?.method ?? 'GET';
    const headers = init.headers ?? request?.headers;
    let body = normalizeBody(init.body);
    if (body === undefined && request && method !== 'GET' && method !== 'HEAD') {
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength > 0) body = new Uint8Array(buffer);
    }

    const response = await transport(validation.url, {
      ...(method !== undefined ? { method } : {}),
      ...(headers !== undefined ? { headers } : {}),
      ...(body !== undefined ? { body } : {}),
      ...(signal ? { signal } : {}),
      lookup: pinnedLookup,
    });

    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      throw new NonPublicDestinationError('redirect');
    }

    return response;
  };
}
