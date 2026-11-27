import { describe, expect, it } from 'vitest';
import { redisConnectionOptions } from './redis-connection.js';

describe('Redis connection configuration', () => {
  it('passes Redis URL credentials and database selection to BullMQ', () => {
    const url = 'redis://worker:pass%40word@redis.internal:6380/2?family=6';

    expect(redisConnectionOptions(url)).toEqual({
      url,
      maxRetriesPerRequest: null,
    });
  });

  it('preserves TLS, credentials, database, and URI query parameters for Rediss', () => {
    const url = 'rediss://worker:pass%40word@redis.internal:6381/4?connectTimeout=2500';

    expect(redisConnectionOptions(url)).toEqual({
      url,
      maxRetriesPerRequest: null,
    });
  });

  it('normalizes the protocol casing before BullMQ parses the Rediss URL', () => {
    const options = redisConnectionOptions('REDISS://worker:password@redis.internal:6381/4');

    expect(options.url).toBe('rediss://worker:password@redis.internal:6381/4');
  });

  it('keeps the worker retry setting authoritative over URI query parameters', () => {
    const options = redisConnectionOptions(
      'redis://redis.internal:6379/4?maxRetriesPerRequest=5&connectTimeout=2500',
    );

    expect(options).toEqual({
      url: 'redis://redis.internal:6379/4?connectTimeout=2500',
      maxRetriesPerRequest: null,
    });
  });

  it.each(['http://redis.internal', 'redis://redis.internal/not-a-database'])(
    'rejects unsupported or malformed Redis URLs: %s',
    (url) => {
      expect(() => redisConnectionOptions(url)).toThrow();
    },
  );
});
