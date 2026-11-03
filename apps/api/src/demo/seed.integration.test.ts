import { account, createDbClient, user } from '@repo/db';
import { hashPassword } from 'better-auth/crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDemoAccounts } from './seed.js';

function getTestDatabaseUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;

  const url = new URL(value);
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

  return value;
}

const testDatabaseUrl = getTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const seedSecret = 'ticket-02-seed-secret-with-at-least-32-characters';
const preservedUserId = crypto.randomUUID();
const preservedUserEmail = `ticket-02-unrelated-${crypto.randomUUID()}@example.test`;
const publicDemoEmails = [
  'su.rui@supportdesk.example',
  'chen.mu@supportdesk.example',
  'xu.zhiyuan@supportdesk.example',
  'lin.zhixia@northwind.example',
];
const privateCustomerEmail = 'isolation.customer@northwind.example';

if (!testDatabaseUrl) {
  describe.skip('demo identity seed integration', () => {});
} else {
  describe('demo identity seed integration', () => {
    const database = createDbClient(testDatabaseUrl);

    beforeAll(async () => {
      const now = new Date();
      await database.db.insert(user).values({
        id: preservedUserId,
        name: 'Unrelated Disabled User',
        email: preservedUserEmail,
        role: 'customer',
        status: 'disabled',
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      });
      await database.db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: preservedUserId,
        providerId: 'credential',
        userId: preservedUserId,
        password: await hashPassword('preserved-test-password'),
        createdAt: now,
        updatedAt: now,
      });
    });

    afterAll(async () => {
      await database.pool.query('DELETE FROM "user" WHERE id = $1', [preservedUserId]);
      await database.pool.end();
    });

    it('creates the five preset users once and preserves unrelated account data', async () => {
      await seedDemoAccounts(database.db, seedSecret);
      await seedDemoAccounts(database.db, seedSecret);

      const users = await database.db
        .select({ email: user.email, role: user.role, status: user.status })
        .from(user)
        .where(inArray(user.email, [...publicDemoEmails, privateCustomerEmail]));
      const preserved = await database.db
        .select({ status: user.status })
        .from(user)
        .where(eq(user.id, preservedUserId));

      expect(users).toHaveLength(5);
      expect(users.filter((entry) => entry.role === 'customer')).toHaveLength(2);
      expect(users.filter((entry) => entry.role === 'agent')).toHaveLength(2);
      expect(users.filter((entry) => entry.role === 'admin')).toHaveLength(1);
      expect(users.every((entry) => entry.status === 'active')).toBe(true);
      expect(preserved).toEqual([{ status: 'disabled' }]);
    });
  });
}
