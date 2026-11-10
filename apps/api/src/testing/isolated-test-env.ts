const defaultTestRedisUrl = 'redis://127.0.0.1:56379/0';

export function assertIsolatedTestDatabaseUrl(
  raw: string | undefined,
  options: { required?: boolean } = {},
): string {
  if (!raw) {
    if (options.required) {
      throw new Error(
        'TEST_DATABASE_URL is required. Start the isolated services with `corepack pnpm test:services:up`.',
      );
    }
    throw new Error('TEST_DATABASE_URL is required.');
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('TEST_DATABASE_URL must be a valid PostgreSQL connection URL.');
  }

  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== '127.0.0.1' ||
    url.port !== '55432' ||
    url.pathname !== '/support_desk_test' ||
    url.username !== 'support_desk_test'
  ) {
    throw new Error(
      'TEST_DATABASE_URL must point to the isolated support-desk-test Compose database on 127.0.0.1:55432.',
    );
  }

  return raw;
}

export function readIsolatedTestDatabaseUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  return assertIsolatedTestDatabaseUrl(raw);
}

export function assertIsolatedTestRedisUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('TEST_REDIS_URL must be a valid Redis connection URL.');
  }

  if (url.protocol !== 'redis:' || url.hostname !== '127.0.0.1' || url.port !== '56379') {
    throw new Error(
      'TEST_REDIS_URL must point to the isolated support-desk-test Compose Redis on 127.0.0.1:56379.',
    );
  }

  return raw;
}

export function readIsolatedTestRedisUrl(raw: string | undefined): string {
  if (!raw) return defaultTestRedisUrl;
  return assertIsolatedTestRedisUrl(raw);
}
