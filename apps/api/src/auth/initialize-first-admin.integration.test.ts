import { fileURLToPath } from 'node:url';
import { account, createDbClient, user } from '@repo/db';
import { and, eq, inArray } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { readIsolatedTestDatabaseUrl } from '../testing/isolated-test-env.js';
import { createCurrentUserResolver } from './identity.js';
import { type AuthInstance, createAuth } from './index.js';
import { runFirstAdminInitializer } from './initialize-first-admin.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const webOrigin = 'http://localhost:3410';
const authConfig = {
  BETTER_AUTH_SECRET: 'first-admin-test-secret-with-at-least-32-characters',
  BETTER_AUTH_URL: 'http://localhost:4410',
  WEB_ORIGIN: webOrigin,
  rateLimit: { enabled: false },
};

if (!testDatabaseUrl) {
  describe.skip('first Admin initializer PostgreSQL integration', () => {});
} else {
  describe('first Admin initializer PostgreSQL integration', () => {
    const databaseName = `first_admin_${crypto.randomUUID().replaceAll('-', '')}`;
    const adminDatabase = createDbClient(testDatabaseUrl);
    let database!: ReturnType<typeof createDbClient>;
    let auth!: AuthInstance;
    let app!: ReturnType<typeof createApp>;
    const output: string[] = [];
    const touchedUserIds: string[] = [];

    function terminal(values: { email: string; password: string; confirmation?: string }) {
      let passwordPromptCount = 0;
      return {
        isInteractive: true,
        readEmail: async () => values.email,
        readPassword: async () => {
          passwordPromptCount += 1;
          return passwordPromptCount === 1
            ? values.password
            : (values.confirmation ?? values.password);
        },
      };
    }

    async function createExistingUser(values: {
      id: string;
      email: string;
      role: 'admin' | 'agent' | 'customer';
      banned?: boolean;
    }) {
      touchedUserIds.push(values.id);
      await database.db.insert(user).values({
        id: values.id,
        name: 'Existing account',
        email: values.email,
        role: values.role,
        banned: values.banned ?? false,
        emailVerified: true,
      });
    }

    async function initialize(
      values: { email: string; password: string; confirmation?: string },
      options: { businessWritesAllowed?: boolean; isInteractive?: boolean } = {},
    ) {
      return runFirstAdminInitializer({
        database: database.db,
        auth,
        businessWritesAllowed: options.businessWritesAllowed ?? true,
        terminal: { ...terminal(values), isInteractive: options.isInteractive ?? true },
        write: (message) => output.push(message),
      });
    }

    beforeAll(async () => {
      await adminDatabase.pool.query(`CREATE DATABASE "${databaseName}"`);
      const databaseUrl = new URL(testDatabaseUrl);
      databaseUrl.pathname = `/${databaseName}`;
      database = createDbClient(databaseUrl.toString());
      await migrate(database.db, {
        migrationsFolder: fileURLToPath(
          new URL('../../../../packages/db/drizzle', import.meta.url),
        ),
      });
      auth = createAuth(database.db, authConfig);
      app = createApp(
        webOrigin,
        (request) => auth.handler(request),
        createCurrentUserResolver(auth, database.db),
        { auth, database: database.db, businessWritesAllowed: true },
      );
    });

    beforeEach(() => {
      output.length = 0;
    });

    afterEach(async () => {
      if (touchedUserIds.length > 0) {
        await database.db.delete(user).where(inArray(user.id, touchedUserIds));
        touchedUserIds.length = 0;
      }
    });

    afterAll(async () => {
      await database.pool.end();
      await adminDatabase.pool.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
      await adminDatabase.pool.end();
    });

    it('creates an Active Admin who can sign in and open authorized pages', async () => {
      const email = `first-admin-${crypto.randomUUID()}@example.test`;
      const password = 'first-admin-secure-password';
      const result = await initialize({ email, password });
      const [created] = await database.db.select().from(user).where(eq(user.email, email));
      if (created) touchedUserIds.push(created.id);
      const [credential] = await database.db
        .select({ password: account.password })
        .from(account)
        .where(and(eq(account.userId, created?.id ?? ''), eq(account.providerId, 'credential')));

      expect(result).toEqual({ status: 'initialized' });
      expect(created).toMatchObject({ name: 'Admin', email, role: 'admin', banned: false });
      expect(credential?.password).toBeDefined();
      expect(credential?.password).not.toBe(password);
      expect(output.join('\n')).not.toContain(password);

      const signIn = await app.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Origin: webOrigin },
        body: JSON.stringify({ email, password }),
      });
      const cookie = signIn.headers
        .getSetCookie()
        .map((entry) => entry.split(';', 1)[0])
        .join('; ');
      expect(signIn.ok, await signIn.clone().text()).toBe(true);

      const currentUser = await app.request('/api/v1/me', { headers: { Cookie: cookie } });
      expect(currentUser.status).toBe(200);
      expect(await currentUser.json()).toMatchObject({ data: { role: 'admin', status: 'active' } });

      const adminDirectory = await app.request('/api/v1/agents', { headers: { Cookie: cookie } });
      expect(adminDirectory.status).toBe(200);

      const repeated = await initialize({
        email: `ignored-${crypto.randomUUID()}@example.test`,
        password,
      });
      expect(repeated.status).toBe('rejected');
      expect(output.join('\n')).toMatch(/already been initialized/i);

      const currentUserAfterRepeat = await app.request('/api/v1/me', {
        headers: { Cookie: cookie },
      });
      expect(currentUserAfterRepeat.status).toBe(200);
    });

    it('requires an interactive terminal and full-business mode before prompting', async () => {
      const readEmail = async () => {
        throw new Error('email prompt must not run');
      };
      const noTerminal = await runFirstAdminInitializer({
        database: database.db,
        auth,
        businessWritesAllowed: true,
        terminal: { isInteractive: false, readEmail, readPassword: async () => '' },
        write: (message) => output.push(message),
      });
      const demoMode = await initialize(
        { email: `demo-${crypto.randomUUID()}@example.test`, password: 'unused-password' },
        { businessWritesAllowed: false },
      );

      expect(noTerminal.status).toBe('rejected');
      expect(demoMode.status).toBe('rejected');
      expect(output.join('\n')).toMatch(/interactive terminal/i);
      expect(output.join('\n')).toMatch(/full-business mode/i);
    });

    it('rejects invalid credentials and a mismatched confirmation without creating an account', async () => {
      const invalidEmail = `not-an-email-${crypto.randomUUID()}`;
      const invalid = await initialize({ email: invalidEmail, password: 'short' });
      const mismatchEmail = `first-admin-mismatch-${crypto.randomUUID()}@example.test`;
      const mismatch = await initialize({
        email: mismatchEmail,
        password: 'first-admin-secure-password',
        confirmation: 'another-secure-password',
      });
      const [partialAccount] = await database.db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, mismatchEmail));

      expect(invalid.status).toBe('rejected');
      expect(mismatch.status).toBe('rejected');
      expect(output.join('\n')).toMatch(/valid email and a password/i);
      expect(output.join('\n')).toMatch(/passwords do not match/i);
      expect(partialAccount).toBeUndefined();
      expect(output.join('\n')).not.toContain('first-admin-secure-password');
    });

    it('rejects case-insensitive email duplicates across roles', async () => {
      const email = `first-admin-duplicate-${crypto.randomUUID()}@example.test`;
      const existingId = `first-admin-existing-${crypto.randomUUID()}`;
      await createExistingUser({ id: existingId, email, role: 'customer' });

      const result = await initialize({
        email: email.toUpperCase(),
        password: 'first-admin-secure-password',
      });
      const [sameEmail] = await database.db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, email));

      expect(result.status).toBe('rejected');
      expect(sameEmail?.id).toBe(existingId);
      expect(output.join('\n')).toMatch(/email is already in use/i);
    });

    it.each([false, true])('preserves an existing Admin when banned=%s', async (banned) => {
      const existingId = `first-admin-existing-admin-${crypto.randomUUID()}`;
      await createExistingUser({
        id: existingId,
        email: `seed-admin-${crypto.randomUUID()}@example.test`,
        role: 'admin',
        banned,
      });
      const [before] = await database.db.select().from(user).where(eq(user.id, existingId));
      const readEmail = async () => {
        throw new Error('an existing Admin must be rejected before prompting');
      };

      const result = await runFirstAdminInitializer({
        database: database.db,
        auth,
        businessWritesAllowed: true,
        terminal: { isInteractive: true, readEmail, readPassword: async () => '' },
        write: (message) => output.push(message),
      });
      const [after] = await database.db.select().from(user).where(eq(user.id, existingId));

      expect(result.status).toBe('rejected');
      expect(after).toEqual(before);
      expect(output.join('\n')).toMatch(/already been initialized/i);
    });

    it('rolls back the user if Better Auth cannot create the credential', async () => {
      const email = `first-admin-failed-write-${crypto.randomUUID()}@example.test`;
      const trigger = `first_admin_fail_${crypto.randomUUID().replaceAll('-', '')}`;
      const password = 'first-admin-secure-password';
      await database.pool.query(`
        CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.provider_id = 'credential' THEN
            RAISE EXCEPTION 'Credential fixture failure';
          END IF;
          RETURN NEW;
        END $$;
        CREATE TRIGGER ${trigger} BEFORE INSERT ON account
        FOR EACH ROW EXECUTE FUNCTION ${trigger}();
      `);

      try {
        const result = await initialize({ email, password });
        const [users] = await database.db
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, email));
        const credentials = await database.db
          .select({ id: account.id })
          .from(account)
          .innerJoin(user, eq(account.userId, user.id))
          .where(and(eq(user.email, email), eq(account.providerId, 'credential')));

        expect(result.status).toBe('rejected');
        expect(users).toBeUndefined();
        expect(credentials).toHaveLength(0);
        expect(output.join('\n')).not.toContain(password);
      } finally {
        await database.pool.query(`DROP TRIGGER IF EXISTS ${trigger} ON account`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${trigger}()`);
      }
    });
  });
}
