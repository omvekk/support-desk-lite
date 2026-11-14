import { describe, expect, it } from 'vitest';
import {
  assertIsolatedTestDatabaseUrl,
  assertIsolatedTestRedisUrl,
  readIsolatedTestDatabaseUrl,
  readIsolatedTestRedisUrl,
} from './isolated-test-env.js';

const validDatabase =
  'postgresql://support_desk_test:support_desk_test@127.0.0.1:55432/support_desk_test';
const validRedis = 'redis://127.0.0.1:56379/0';

describe('isolated test env guards', () => {
  it('treats missing database configuration as unset integration', () => {
    expect(readIsolatedTestDatabaseUrl(undefined)).toBeUndefined();
  });

  it('rejects explicit invalid database targets before connection', () => {
    expect(() => readIsolatedTestDatabaseUrl('postgresql://app@localhost:5432/production')).toThrow(
      /127\.0\.0\.1:55432/,
    );
  });

  it('accepts the isolated database target', () => {
    expect(assertIsolatedTestDatabaseUrl(validDatabase, { required: true })).toBe(validDatabase);
  });

  it('falls back to the supported local Redis when unset', () => {
    expect(readIsolatedTestRedisUrl(undefined)).toBe(validRedis);
  });

  it('rejects explicit invalid Redis targets before connection', () => {
    expect(() => readIsolatedTestRedisUrl('redis://127.0.0.1:6379/0')).toThrow(/56379/);
  });

  it('accepts the isolated Redis target', () => {
    expect(assertIsolatedTestRedisUrl(validRedis)).toBe(validRedis);
  });
});
