import { describe, expect, it } from 'vitest';
import { redisConnectionOptions } from './redis-connection.js';

describe('Redis connection configuration', () => {
  it('preserves Redis URL credentials and path settings while parsing family numerically', () => {
    expect(
      redisConnectionOptions('redis://worker:pass%40word@redis.internal:6380/2?family=6'),
    ).toEqual({
      url: 'redis://worker:pass%40word@redis.internal:6380/2',
      maxRetriesPerRequest: null,
      family: 6,
    });
  });

  it('preserves TLS, credentials, and path settings while parsing connectTimeout numerically', () => {
    expect(
      redisConnectionOptions(
        'rediss://worker:pass%40word@redis.internal:6381/4?connectTimeout=2500',
      ),
    ).toEqual({
      url: 'rediss://worker:pass%40word@redis.internal:6381/4',
      maxRetriesPerRequest: null,
      connectTimeout: 2500,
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
      url: 'redis://redis.internal:6379/4',
      maxRetriesPerRequest: null,
      connectTimeout: 2500,
    });
  });

  it.each([
    'rediss://redis.internal:6380/?tls=',
    'redis://redis.internal/?db=4',
    'redis://redis.internal/?port=6380',
    'redis://redis.internal/?unknownOption=value',
  ])('rejects unsupported Redis URL query parameters: %s', (url) => {
    expect(() => redisConnectionOptions(url)).toThrow(/query parameter/);
  });

  it('does not echo untrusted unsupported query parameter names', () => {
    expect(() =>
      redisConnectionOptions('redis://redis.internal/?unknown%0Aparameter=value'),
    ).toThrowError(
      /^REDIS_URL has an unsupported query parameter; supported parameters are connectTimeout and family$/,
    );
  });

  it.each([
    'redis://redis.internal/?connectTimeout=',
    'redis://redis.internal/?connectTimeout=2500ms',
    'redis://redis.internal/?connectTimeout=0',
    'redis://redis.internal/?connectTimeout=2147483648',
    'redis://redis.internal/?connectTimeout=1000&connectTimeout=2000',
    'redis://redis.internal/?family=5',
  ])('rejects invalid supported Redis URL query parameters: %s', (url) => {
    expect(() => redisConnectionOptions(url)).toThrow();
  });

  it('keeps Redis defaults when the URL omits database and port', () => {
    expect(redisConnectionOptions('redis://redis.internal')).toEqual({
      url: 'redis://redis.internal',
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
