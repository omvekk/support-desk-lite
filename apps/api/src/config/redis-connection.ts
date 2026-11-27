import type { RedisOptions } from 'bullmq';

/** Validate the Redis URL shape while leaving URI option parsing to BullMQ/ioredis. */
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

  // ioredis only enables TLS when the URL protocol is lowercase. Keep the
  // worker's blocking-connection retry policy authoritative over URL options.
  url.searchParams.delete('maxRetriesPerRequest');

  return { url: url.toString(), maxRetriesPerRequest: null };
}
