import { account, createDbClient, user } from '@repo/db';
import { hashPassword } from 'better-auth/crypto';

const mode = process.argv[2];
const testEmail = 'ticket-01-playwright@supportdesk.test';
const testPassword = 'ticket-01-playwright-password';
const testUserId = 'ticket-01-playwright-user';
const testAdminEmail = 'ticket-03-playwright-admin@supportdesk.test';
const testAdminPassword = 'ticket-03-playwright-admin-password';
const testAdminUserId = 'ticket-03-playwright-admin';
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (mode !== 'up' && mode !== 'down') {
  throw new Error('Usage: pnpm --filter @repo/api test:fixture {up|down}');
}
if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL is required for the isolated Playwright fixture.');
}

const databaseUrl = new URL(testDatabaseUrl);
if (
  databaseUrl.protocol !== 'postgresql:' ||
  databaseUrl.hostname !== '127.0.0.1' ||
  databaseUrl.port !== '55432' ||
  databaseUrl.pathname !== '/support_desk_test' ||
  databaseUrl.username !== 'support_desk_test'
) {
  throw new Error(
    'TEST_DATABASE_URL must point to the isolated support-desk-test Compose database on 127.0.0.1:55432.',
  );
}

const database = createDbClient(testDatabaseUrl);

try {
  if (mode === 'up') {
    await database.pool.query('DELETE FROM "user" WHERE email = $1', [testEmail]);
    await database.pool.query('DELETE FROM "user" WHERE email = $1', [testAdminEmail]);

    const now = new Date();
    await database.db.insert(user).values({
      id: testUserId,
      name: 'Ticket 01 browser fixture',
      email: testEmail,
      role: 'agent',
      status: 'active',
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: testUserId,
      providerId: 'credential',
      userId: testUserId,
      password: await hashPassword(testPassword),
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(user).values({
      id: testAdminUserId,
      name: 'Ticket 03 browser admin',
      email: testAdminEmail,
      role: 'admin',
      status: 'active',
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    await database.db.insert(account).values({
      id: crypto.randomUUID(),
      accountId: testAdminUserId,
      providerId: 'credential',
      userId: testAdminUserId,
      password: await hashPassword(testAdminPassword),
      createdAt: now,
      updatedAt: now,
    });
  } else {
    await database.pool.query('DELETE FROM "user" WHERE id = $1', [testUserId]);
    await database.pool.query('DELETE FROM "user" WHERE id = $1', [testAdminUserId]);
  }
} finally {
  await database.pool.end();
}
