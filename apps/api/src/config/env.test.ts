import { describe, expect, it } from 'vitest';
import { parseApiEnv } from './env.js';

describe('API environment contract', () => {
  const valid = {
    WEB_ORIGIN: 'http://localhost:3000',
    BETTER_AUTH_URL: 'http://localhost:4000',
    BETTER_AUTH_SECRET: 'a-secure-test-secret-that-is-at-least-32-characters',
    DATABASE_URL: 'postgresql://dev:dev@localhost:5432/dev',
  };
  it('accepts required auth and database configuration and API defaults', () => {
    expect(parseApiEnv({ ...valid, WEB_ORIGIN: 'http://localhost:3000/' }).WEB_ORIGIN).toBe(
      valid.WEB_ORIGIN,
    );
    expect(parseApiEnv(valid).PORT).toBe(4000);
    expect(parseApiEnv(valid).BUSINESS_READ_ONLY).toBe(false);
  });
  it.each([
    ['true', true],
    ['false', false],
  ] as const)('parses read-only mode value %s', (BUSINESS_READ_ONLY, expected) => {
    expect(parseApiEnv({ ...valid, BUSINESS_READ_ONLY }).BUSINESS_READ_ONLY).toBe(expected);
  });
  it('rejects ambiguous read-only mode values', () => {
    expect(() => parseApiEnv({ ...valid, BUSINESS_READ_ONLY: 'yes' })).toThrow(
      'BUSINESS_READ_ONLY',
    );
  });
  it.each(['redis://localhost:6379/0', 'rediss://user:password@cache.example/2'])(
    'accepts Redis URL %s',
    (REDIS_URL) => expect(parseApiEnv({ ...valid, REDIS_URL }).REDIS_URL).toBe(REDIS_URL),
  );
  it.each(['http://localhost:6379', 'not-a-url'])('rejects unsupported Redis URL %s', (REDIS_URL) =>
    expect(() => parseApiEnv({ ...valid, REDIS_URL })).toThrow('REDIS_URL'),
  );
  it('requires origin even in development', () =>
    expect(() => parseApiEnv({})).toThrow('WEB_ORIGIN'));
  it.each(['0', '65536', '1.5', '', 'oops'])('rejects port %s', (PORT) => {
    expect(() => parseApiEnv({ ...valid, PORT })).toThrow('PORT');
  });
  it.each([
    'ftp://host',
    'https://host/path',
    'https://user:secret@host',
    'https://host?q=1',
    'https://host/#x',
  ])('rejects origin %s', (WEB_ORIGIN) => {
    expect(() => parseApiEnv({ WEB_ORIGIN })).toThrow('WEB_ORIGIN');
  });
  it.each([
    'ftp://host',
    'https://host/path',
    'https://user:secret@host',
    'https://host?q=1',
    'https://host/#x',
  ])('rejects Better Auth URL %s', (BETTER_AUTH_URL) => {
    expect(() => parseApiEnv({ ...valid, BETTER_AUTH_URL })).toThrow('BETTER_AUTH_URL');
  });
  it('requires the Better Auth secret to contain at least 32 characters', () => {
    expect(() => parseApiEnv({ ...valid, BETTER_AUTH_SECRET: 'short' })).toThrow(
      'BETTER_AUTH_SECRET',
    );
  });
  it.each(['BETTER_AUTH_URL', 'BETTER_AUTH_SECRET', 'DATABASE_URL'] as const)(
    'requires %s',
    (key) => {
      const input: Record<string, string | undefined> = { ...valid };
      delete input[key];
      expect(() => parseApiEnv(input)).toThrow(key);
    },
  );
  it.each(['postgres://user:secret@db/name', 'postgresql://db/name'])(
    'accepts database %s',
    (DATABASE_URL) => {
      expect(parseApiEnv({ ...valid, DATABASE_URL }).DATABASE_URL).toBe(DATABASE_URL);
    },
  );
  it.each(['https://user:secret@host/db', 'postgres://host', 'not-secret'])(
    'rejects database without leaking %s',
    (DATABASE_URL) => {
      try {
        parseApiEnv({ ...valid, DATABASE_URL });
        throw new Error('expected rejection');
      } catch (error) {
        expect(String(error)).toContain('DATABASE_URL');
        expect(String(error)).not.toContain(DATABASE_URL);
      }
    },
  );
  it('keeps the provider encryption key optional for read-only startup', () => {
    expect(parseApiEnv(valid).AI_PROVIDER_ENCRYPTION_KEY).toBeUndefined();
    expect(
      parseApiEnv({ ...valid, AI_PROVIDER_ENCRYPTION_KEY: undefined }).AI_PROVIDER_ENCRYPTION_KEY,
    ).toBeUndefined();
  });
  it.each(['', '   ', '\t\n'])(
    'treats a blank provider encryption key %j as absent for read-only startup',
    (AI_PROVIDER_ENCRYPTION_KEY) => {
      expect(parseApiEnv({ ...valid, AI_PROVIDER_ENCRYPTION_KEY }).AI_PROVIDER_ENCRYPTION_KEY).toBe(
        undefined,
      );
    },
  );
  it('accepts a valid provider encryption key', () => {
    const key = Buffer.alloc(32, 3).toString('base64');
    expect(
      parseApiEnv({ ...valid, AI_PROVIDER_ENCRYPTION_KEY: key }).AI_PROVIDER_ENCRYPTION_KEY,
    ).toBe(key);
  });
  it.each(['not-base64!', Buffer.alloc(16, 3).toString('base64')])(
    'rejects an invalid provider encryption key without echoing it',
    (AI_PROVIDER_ENCRYPTION_KEY) => {
      try {
        parseApiEnv({ ...valid, AI_PROVIDER_ENCRYPTION_KEY });
        throw new Error('expected rejection');
      } catch (error) {
        expect(String(error)).toContain('AI_PROVIDER_ENCRYPTION_KEY');
        expect(String(error)).not.toContain(AI_PROVIDER_ENCRYPTION_KEY);
      }
    },
  );
});
