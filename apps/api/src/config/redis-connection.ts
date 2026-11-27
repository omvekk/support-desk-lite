import type { RedisOptions } from 'bullmq';

const supportedQueryParameters = new Set(['connectTimeout', 'family']);
const supportedQueryParameterList = [...supportedQueryParameters].join(' and ');
const maximumConnectTimeout = 2_147_483_647;

function readSingleIntegerQueryParameter(url: URL, name: string): number | undefined {
  const values = url.searchParams.getAll(name);
  if (values.length === 0) return undefined;
  if (values.length !== 1 || !/^\d+$/.test(values[0] ?? '')) {
    throw new Error(`REDIS_URL query parameter ${name} must be a single integer`);
  }

  const value = Number(values[0]);
  if (!Number.isSafeInteger(value)) {
    throw new Error(`REDIS_URL query parameter ${name} must be a safe integer`);
  }
  return value;
}

/** Validate Redis URL semantics and translate supported query options to typed values. */
export function redisConnectionOptions(redisUrl: string): RedisOptions {
  const url = new URL(redisUrl);
  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new Error('REDIS_URL must use redis:// or rediss://');
  }
  if (!url.hostname) throw new Error('REDIS_URL must include a host');

  const database = url.pathname.slice(1);
  if (database && !/^\d+$/.test(database)) {
    throw new Error('REDIS_URL database must be numeric');
  }
  try {
    decodeURIComponent(url.username);
    decodeURIComponent(url.password);
  } catch {
    throw new Error('REDIS_URL credentials must be percent encoded');
  }

  url.searchParams.forEach((_value, name) => {
    if (name !== 'maxRetriesPerRequest' && !supportedQueryParameters.has(name)) {
      throw new Error(
        `REDIS_URL has an unsupported query parameter; supported parameters are ${supportedQueryParameterList}`,
      );
    }
  });

  const connectTimeout = readSingleIntegerQueryParameter(url, 'connectTimeout');
  if (
    connectTimeout !== undefined &&
    (connectTimeout < 1 || connectTimeout > maximumConnectTimeout)
  ) {
    throw new Error(
      `REDIS_URL connectTimeout must be between 1 and ${maximumConnectTimeout} milliseconds`,
    );
  }

  const family = readSingleIntegerQueryParameter(url, 'family');
  if (family !== undefined && family !== 0 && family !== 4 && family !== 6) {
    throw new Error('REDIS_URL family must be 0, 4, or 6');
  }

  // ioredis only enables TLS when the URL protocol is lowercase. Keep queue
  // targets and typed connection options out of ioredis's raw query parser.
  // BullMQ Workers require maxRetriesPerRequest: null regardless of the URL.
  url.search = '';

  return {
    url: url.toString(),
    maxRetriesPerRequest: null,
    ...(connectTimeout === undefined ? {} : { connectTimeout }),
    ...(family === undefined ? {} : { family }),
  };
}
