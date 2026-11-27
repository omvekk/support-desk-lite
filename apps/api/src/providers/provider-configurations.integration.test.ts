import {
  apiErrorResponseSchema,
  type CurrentUser,
  currentUserSchema,
  embeddingRebuildSummarySuccessResponseSchema,
  type ProviderConfiguration,
  providerConfigurationActivationSuccessResponseSchema,
  providerConfigurationListSuccessResponseSchema,
  providerConfigurationSuccessResponseSchema,
} from '@repo/contracts';
import {
  createDbClient,
  embeddingActivation,
  providerConfiguration,
  providerDefault,
  user,
  userAccountStatus,
} from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { readIsolatedTestDatabaseUrl } from '../testing/isolated-test-env.js';
import { createApiKeyCipher } from './api-key-cipher.js';
import { updateProviderConfiguration } from './update-provider-configuration.js';

const testDatabaseUrl = readIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const webOrigin = 'http://localhost:3410';

if (!testDatabaseUrl) {
  describe.skip('provider configuration integration', () => {});
} else {
  describe('provider configuration integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const cipher = createApiKeyCipher(Buffer.alloc(32, 11));
    const suffix = crypto.randomUUID();
    const adminId = `ai-01-admin-${suffix}`;
    const agentId = `ai-01-agent-${suffix}`;
    const customerId = `ai-01-customer-${suffix}`;
    const disabledAdminId = `ai-01-disabled-admin-${suffix}`;
    let readOnlyQueueCalls = 0;
    const fixtures: CurrentUser[] = [
      {
        id: adminId,
        name: 'AI 01 Admin',
        email: `ai-01-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: agentId,
        name: 'AI 01 Agent',
        email: `ai-01-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: customerId,
        name: 'AI 01 Customer',
        email: `ai-01-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: disabledAdminId,
        name: 'AI 01 Disabled Admin',
        email: `ai-01-disabled-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'disabled',
      },
    ];
    const createdConfigurationIds: string[] = [];

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-ai-01-user');
      if (!id) return null;
      const [record] = await database.db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: userAccountStatus,
        })
        .from(user)
        .where(eq(user.id, id))
        .limit(1);
      if (record?.status !== 'active') return null;
      const parsed = currentUserSchema.safeParse(record);
      return parsed.success ? parsed.data : null;
    };

    const app = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: database.db, businessWritesAllowed: true, apiKeyCipher: cipher },
    );
    const readOnlyApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: false,
        apiKeyCipher: cipher,
        knowledgeIndexQueue: {
          add: async () => {
            readOnlyQueueCalls += 1;
          },
        },
      },
    );

    beforeAll(async () => {
      await database.db.insert(user).values(
        fixtures.map((fixture) => ({
          id: fixture.id,
          name: fixture.name,
          email: fixture.email,
          role: fixture.role,
          banned: fixture.status === 'disabled',
          emailVerified: true,
        })),
      );
    });

    beforeEach(async () => {
      await database.db
        .insert(providerDefault)
        .values([
          { providerType: 'analysis', providerConfigurationId: null },
          { providerType: 'embedding', providerConfigurationId: null },
        ])
        .onConflictDoNothing();
      await database.db
        .update(providerDefault)
        .set({ providerConfigurationId: null, embeddingActivationId: null });
    });

    afterAll(async () => {
      if (createdConfigurationIds.length > 0) {
        await database.db
          .update(providerDefault)
          .set({ providerConfigurationId: null, embeddingActivationId: null })
          .where(inArray(providerDefault.providerConfigurationId, createdConfigurationIds));
        await database.db
          .delete(embeddingActivation)
          .where(inArray(embeddingActivation.providerConfigurationId, createdConfigurationIds));
        await database.db
          .delete(providerConfiguration)
          .where(inArray(providerConfiguration.id, createdConfigurationIds));
      }
      await database.db.delete(user).where(
        inArray(
          user.id,
          fixtures.map((fixture) => fixture.id),
        ),
      );
      await database.pool.end();
    });

    async function parseSuccess<T>(response: Response, schema: { parse: (value: unknown) => T }) {
      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
      return schema.parse(await response.json());
    }

    async function parseError(response: Response) {
      return apiErrorResponseSchema.parse(await response.json());
    }

    function headers(userId?: string, withJson = false): Record<string, string> {
      return {
        ...(withJson ? { 'content-type': 'application/json' } : {}),
        ...(userId ? { 'x-ai-01-user': userId } : {}),
      };
    }

    async function createConfiguration(
      providerType: 'analysis' | 'embedding',
      overrides: Record<string, unknown> = {},
      key = `sk-${providerType}-${crypto.randomUUID()}`,
      targetApp = app,
    ): Promise<{ configuration: ProviderConfiguration; apiKey: string }> {
      const response = await targetApp.request('/api/v1/providers', {
        method: 'POST',
        headers: headers(adminId, true),
        body: JSON.stringify({
          providerType,
          displayName: `AI 01 ${providerType} ${crypto.randomUUID().slice(0, 8)}`,
          baseUrl: 'https://api.example.com/v1',
          modelId: `${providerType}-model`,
          requestDimensions: providerType === 'embedding',
          apiKey: key,
          ...overrides,
        }),
      });
      const body = await parseSuccess(response, providerConfigurationSuccessResponseSchema);
      createdConfigurationIds.push(body.data.id);
      return { configuration: body.data, apiKey: key };
    }

    async function activate(configurationId: string) {
      const response = await app.request(`/api/v1/providers/${configurationId}/default`, {
        method: 'POST',
        headers: headers(adminId),
      });
      return parseSuccess(response, providerConfigurationActivationSuccessResponseSchema);
    }

    async function listConfigurations() {
      const response = await app.request('/api/v1/providers', { headers: headers(adminId) });
      return parseSuccess(response, providerConfigurationListSuccessResponseSchema);
    }

    async function readCiphertext(configurationId: string) {
      const [row] = await database.db
        .select({ apiKeyEncrypted: providerConfiguration.apiKeyEncrypted })
        .from(providerConfiguration)
        .where(eq(providerConfiguration.id, configurationId))
        .limit(1);
      if (!row) throw new Error('Provider configuration row was not found');
      return row.apiKeyEncrypted;
    }

    it('lets Admin create, list, and edit inactive configurations without exposing credentials', async () => {
      const analysis = await createConfiguration('analysis');
      const embedding = await createConfiguration('embedding');

      const list = await listConfigurations();
      const listedAnalysis = list.data.items.find((item) => item.id === analysis.configuration.id);
      const listedEmbedding = list.data.items.find(
        (item) => item.id === embedding.configuration.id,
      );
      expect(listedAnalysis?.isDefault).toBe(false);
      expect(listedAnalysis?.requestDimensions).toBe(false);
      expect(listedEmbedding?.requestDimensions).toBe(true);
      expect(embedding.configuration.requestDimensions).toBe(true);

      const serialized = JSON.stringify(list);
      expect(serialized).not.toContain(analysis.apiKey);
      expect(serialized).not.toContain('apiKey');
      expect(serialized).not.toContain('apiKeyEncrypted');

      const ciphertext = await readCiphertext(analysis.configuration.id);
      expect(ciphertext).not.toBe(analysis.apiKey);
      expect(ciphertext).not.toContain(analysis.apiKey);
      expect(ciphertext.startsWith('v1.')).toBe(true);
      expect(cipher.decrypt(ciphertext, 'analysis')).toBe(analysis.apiKey);

      const renamed = await app.request(`/api/v1/providers/${analysis.configuration.id}`, {
        method: 'PATCH',
        headers: headers(adminId, true),
        body: JSON.stringify({ displayName: 'Renamed inactive analysis' }),
      });
      const renamedBody = await parseSuccess(renamed, providerConfigurationSuccessResponseSchema);
      expect(renamedBody.data.displayName).toBe('Renamed inactive analysis');
      expect(JSON.stringify(renamedBody)).not.toContain(analysis.apiKey);

      const replacementKey = `sk-replacement-${crypto.randomUUID()}`;
      const replaced = await app.request(`/api/v1/providers/${analysis.configuration.id}`, {
        method: 'PATCH',
        headers: headers(adminId, true),
        body: JSON.stringify({ apiKey: replacementKey }),
      });
      await parseSuccess(replaced, providerConfigurationSuccessResponseSchema);
      const replacedCiphertext = await readCiphertext(analysis.configuration.id);
      expect(replacedCiphertext).not.toBe(ciphertext);
      expect(cipher.decrypt(replacedCiphertext, 'analysis')).toBe(replacementKey);

      const invalidDimensions = await app.request('/api/v1/providers', {
        method: 'POST',
        headers: headers(adminId, true),
        body: JSON.stringify({
          providerType: 'analysis',
          displayName: 'Invalid dimensions',
          baseUrl: 'https://api.example.com/v1',
          modelId: 'analysis-model',
          apiKey: 'sk-invalid-dimensions',
          requestDimensions: true,
        }),
      });
      expect(invalidDimensions.status).toBe(400);
      expect((await parseError(invalidDimensions)).error.code).toBe('VALIDATION_ERROR');
    });

    it('denies Agent and Customer access, requires an active session, and respects read-only mode', async () => {
      const { configuration } = await createConfiguration('analysis');

      for (const userId of [agentId, customerId]) {
        const list = await app.request('/api/v1/providers', { headers: headers(userId) });
        expect(list.status).toBe(403);
        expect((await parseError(list)).error.code).toBe('FORBIDDEN');

        const create = await app.request('/api/v1/providers', {
          method: 'POST',
          headers: headers(userId, true),
          body: JSON.stringify({
            providerType: 'analysis',
            displayName: 'Denied',
            baseUrl: 'https://api.example.com/v1',
            modelId: 'analysis-model',
            apiKey: 'sk-denied',
          }),
        });
        expect(create.status).toBe(403);

        const update = await app.request(`/api/v1/providers/${configuration.id}`, {
          method: 'PATCH',
          headers: headers(userId, true),
          body: JSON.stringify({ displayName: 'Denied update' }),
        });
        expect(update.status).toBe(403);

        const activation = await app.request(`/api/v1/providers/${configuration.id}/default`, {
          method: 'POST',
          headers: headers(userId),
        });
        expect(activation.status).toBe(403);
      }

      const anonymous = await app.request('/api/v1/providers');
      expect(anonymous.status).toBe(401);
      expect((await parseError(anonymous)).error.code).toBe('UNAUTHORIZED');

      const disabled = await app.request('/api/v1/providers', {
        headers: headers(disabledAdminId),
      });
      expect(disabled.status).toBe(401);

      const readOnlyList = await readOnlyApp.request('/api/v1/providers', {
        headers: headers(adminId),
      });
      expect(readOnlyList.status).toBe(200);
      const readOnlyListBody = await parseSuccess(
        readOnlyList,
        providerConfigurationListSuccessResponseSchema,
      );
      expect(readOnlyListBody.data.items.some((item) => item.id === configuration.id)).toBe(true);
      expect(readOnlyListBody.data.defaults.analysis).toBeNull();
      expect(JSON.stringify(readOnlyListBody)).not.toMatch(/apiKey|ciphertext/i);

      const readOnlyRebuild = await readOnlyApp.request('/api/v1/providers/embedding-rebuild', {
        headers: headers(adminId),
      });
      expect(readOnlyRebuild.status).toBe(200);
      const readOnlyRebuildBody = await parseSuccess(
        readOnlyRebuild,
        embeddingRebuildSummarySuccessResponseSchema,
      );
      expect(readOnlyRebuildBody.data.status).toMatch(
        /^(not_configured|empty|rebuilding|completed|completed_with_failures)$/,
      );

      const configurationsBeforeWrites = await database.db
        .select({ id: providerConfiguration.id })
        .from(providerConfiguration);
      const configurationBeforeWrite = await database.db
        .select({
          displayName: providerConfiguration.displayName,
          baseUrl: providerConfiguration.baseUrl,
          modelId: providerConfiguration.modelId,
          apiKeyEncrypted: providerConfiguration.apiKeyEncrypted,
        })
        .from(providerConfiguration)
        .where(eq(providerConfiguration.id, configuration.id));
      const defaultsBeforeWrites = await database.db
        .select({
          providerType: providerDefault.providerType,
          providerConfigurationId: providerDefault.providerConfigurationId,
        })
        .from(providerDefault);

      const readOnlyCreate = await readOnlyApp.request('/api/v1/providers', {
        method: 'POST',
        headers: headers(adminId, true),
        body: JSON.stringify({
          providerType: 'analysis',
          displayName: 'Read only create',
          baseUrl: 'https://api.example.com/v1',
          modelId: 'analysis-model',
          apiKey: 'sk-read-only',
        }),
      });
      expect(readOnlyCreate.status).toBe(403);
      expect((await parseError(readOnlyCreate)).error.code).toBe('READ_ONLY_MODE');

      for (const request of [
        readOnlyApp.request(`/api/v1/providers/${configuration.id}`, {
          method: 'PATCH',
          headers: headers(adminId, true),
          body: JSON.stringify({ displayName: 'Read only update' }),
        }),
        readOnlyApp.request(`/api/v1/providers/${configuration.id}/default`, {
          method: 'POST',
          headers: headers(adminId),
        }),
      ]) {
        const response = await request;
        expect(response.status).toBe(403);
        expect((await parseError(response)).error.code).toBe('READ_ONLY_MODE');
      }

      expect(
        await database.db.select({ id: providerConfiguration.id }).from(providerConfiguration),
      ).toEqual(configurationsBeforeWrites);
      expect(
        await database.db
          .select({
            displayName: providerConfiguration.displayName,
            baseUrl: providerConfiguration.baseUrl,
            modelId: providerConfiguration.modelId,
            apiKeyEncrypted: providerConfiguration.apiKeyEncrypted,
          })
          .from(providerConfiguration)
          .where(eq(providerConfiguration.id, configuration.id)),
      ).toEqual(configurationBeforeWrite);
      expect(
        await database.db
          .select({
            providerType: providerDefault.providerType,
            providerConfigurationId: providerDefault.providerConfigurationId,
          })
          .from(providerDefault),
      ).toEqual(defaultsBeforeWrites);
      expect(readOnlyQueueCalls).toBe(0);
    });

    it('rejects HTTP, credentials, localhost, and non-public literal destinations', async () => {
      for (const baseUrl of [
        'http://api.example.com/v1',
        'https://user:secret@api.example.com/v1',
        'https://api.example.com/v1?token=secret',
        'https://api.example.com/v1#fragment',
        'https://localhost/v1',
        'https://api.localhost/v1',
        'https://api.local/v1',
        'https://api.internal/v1',
        'https://127.0.0.1/v1',
        'https://[::1]/v1',
        'https://169.254.169.254/latest/meta-data',
        'https://10.0.0.5/v1',
        'https://[::ffff:127.0.0.1]/v1',
      ]) {
        const response = await app.request('/api/v1/providers', {
          method: 'POST',
          headers: headers(adminId, true),
          body: JSON.stringify({
            providerType: 'analysis',
            displayName: `Rejected ${crypto.randomUUID()}`,
            baseUrl,
            modelId: 'analysis-model',
            apiKey: 'sk-rejected',
          }),
        });
        expect(response.status, baseUrl).toBe(400);
        expect((await parseError(response)).error.code, baseUrl).toBe('VALIDATION_ERROR');
      }

      const publicLiteral = await createConfiguration('analysis', {
        baseUrl: 'https://8.8.8.8/v1/',
      });
      expect(publicLiteral.configuration.baseUrl).toBe('https://8.8.8.8/v1');

      const publicIpv6Literal = await createConfiguration('analysis', {
        baseUrl: 'https://[2606:4700:4700::1111]/v1/',
      });
      expect(publicIpv6Literal.configuration.baseUrl).toBe('https://[2606:4700:4700::1111]/v1');
    });

    it('locks every edit on the current default and keeps the new default after switching', async () => {
      const first = await createConfiguration('analysis');
      const second = await createConfiguration('analysis');

      const activatedFirst = await activate(first.configuration.id);
      expect(activatedFirst.data.changed).toBe(true);
      expect(activatedFirst.data.default.providerConfigurationId).toBe(first.configuration.id);
      expect(activatedFirst.data.previousProviderConfigurationId).toBeNull();

      const repeated = await activate(first.configuration.id);
      expect(repeated.data.changed).toBe(false);
      expect(repeated.data.default.updatedAt).toBe(activatedFirst.data.default.updatedAt);

      for (const body of [
        { displayName: 'Blocked rename' },
        { baseUrl: 'https://other.example.com/v1' },
        { modelId: 'blocked-model' },
        { requestDimensions: false },
        { apiKey: 'sk-blocked' },
      ]) {
        const response = await app.request(`/api/v1/providers/${first.configuration.id}`, {
          method: 'PATCH',
          headers: headers(adminId, true),
          body: JSON.stringify(body),
        });
        expect(response.status, JSON.stringify(body)).toBe(409);
        expect((await parseError(response)).error.code, JSON.stringify(body)).toBe('CONFLICT');
      }

      const [lockedRow] = await database.db
        .select({
          displayName: providerConfiguration.displayName,
          apiKeyEncrypted: providerConfiguration.apiKeyEncrypted,
        })
        .from(providerConfiguration)
        .where(eq(providerConfiguration.id, first.configuration.id))
        .limit(1);
      expect(lockedRow?.displayName).toBe(first.configuration.displayName);
      expect(cipher.decrypt(lockedRow?.apiKeyEncrypted ?? '', 'analysis')).toBe(first.apiKey);

      const activatedSecond = await activate(second.configuration.id);
      expect(activatedSecond.data.changed).toBe(true);
      expect(activatedSecond.data.default.providerConfigurationId).toBe(second.configuration.id);
      expect(activatedSecond.data.previousProviderConfigurationId).toBe(first.configuration.id);

      const editedFormerDefault = await app.request(`/api/v1/providers/${first.configuration.id}`, {
        method: 'PATCH',
        headers: headers(adminId, true),
        body: JSON.stringify({ displayName: 'Former default renamed' }),
      });
      const editedBody = await parseSuccess(
        editedFormerDefault,
        providerConfigurationSuccessResponseSchema,
      );
      expect(editedBody.data.isDefault).toBe(false);
      expect(editedBody.data.displayName).toBe('Former default renamed');

      const afterEdit = await listConfigurations();
      expect(afterEdit.data.defaults.analysis?.providerConfigurationId).toBe(
        second.configuration.id,
      );
      expect(
        afterEdit.data.items.find((item) => item.id === first.configuration.id)?.isDefault,
      ).toBe(false);

      const activationOfCurrentDefault = await activate(second.configuration.id);
      expect(activationOfCurrentDefault.data.changed).toBe(false);

      const embedding = await createConfiguration('embedding');
      const embeddingDefault = await app.request(
        `/api/v1/providers/${embedding.configuration.id}/default`,
        { method: 'POST', headers: headers(adminId) },
      );
      const embeddingActivationBody = await parseSuccess(
        embeddingDefault,
        providerConfigurationActivationSuccessResponseSchema,
      );
      expect(embeddingActivationBody.data.changed).toBe(true);
      expect(embeddingActivationBody.data.default.providerConfigurationId).toBe(
        embedding.configuration.id,
      );
      expect(embeddingActivationBody.data.embeddingRebuild?.activationId).toBeTruthy();
      expect(embeddingActivationBody.data.embeddingRebuild?.providerConfigurationId).toBe(
        embedding.configuration.id,
      );
    });

    it('applies the CASL provider resource condition inside the update command', async () => {
      const { configuration } = await createConfiguration('analysis');
      const agent = fixtures.find((fixture) => fixture.id === agentId);
      if (!agent) throw new Error('Agent fixture was not found');

      // The HTTP handler rejects Agents first; calling the command directly
      // proves the write boundary itself applies the resource condition.
      const result = await updateProviderConfiguration(
        database.db,
        configuration.id,
        agent,
        { displayName: 'Agent must not rename' },
        cipher,
        true,
      );

      expect(result).toEqual({ status: 'default_locked' });
      const list = await listConfigurations();
      expect(list.data.items.find((item) => item.id === configuration.id)?.displayName).toBe(
        configuration.displayName,
      );
    });

    it('requires a replacement key when an edit changes the normalized Base URL', async () => {
      const { configuration, apiKey } = await createConfiguration('analysis', {
        baseUrl: 'https://api.example.com/v1/',
      });
      const originalCiphertext = await readCiphertext(configuration.id);

      const sameUrl = await app.request(`/api/v1/providers/${configuration.id}`, {
        method: 'PATCH',
        headers: headers(adminId, true),
        body: JSON.stringify({ baseUrl: 'https://api.example.com/v1' }),
      });
      const sameUrlBody = await parseSuccess(sameUrl, providerConfigurationSuccessResponseSchema);
      expect(sameUrlBody.data.baseUrl).toBe('https://api.example.com/v1');
      expect(await readCiphertext(configuration.id)).toBe(originalCiphertext);
      expect(cipher.decrypt(originalCiphertext, 'analysis')).toBe(apiKey);

      const changedWithoutKey = await app.request(`/api/v1/providers/${configuration.id}`, {
        method: 'PATCH',
        headers: headers(adminId, true),
        body: JSON.stringify({ baseUrl: 'https://other.example.com/v1' }),
      });
      expect(changedWithoutKey.status).toBe(400);
      expect((await parseError(changedWithoutKey)).error.code).toBe(
        'API_KEY_REQUIRED_FOR_BASE_URL_CHANGE',
      );

      const [unchanged] = await database.db
        .select({
          baseUrl: providerConfiguration.baseUrl,
          apiKeyEncrypted: providerConfiguration.apiKeyEncrypted,
        })
        .from(providerConfiguration)
        .where(eq(providerConfiguration.id, configuration.id))
        .limit(1);
      expect(unchanged?.baseUrl).toBe('https://api.example.com/v1');
      expect(unchanged?.apiKeyEncrypted).toBe(originalCiphertext);

      const replacementKey = `sk-base-url-replacement-${crypto.randomUUID()}`;
      const changedWithKey = await app.request(`/api/v1/providers/${configuration.id}`, {
        method: 'PATCH',
        headers: headers(adminId, true),
        body: JSON.stringify({
          baseUrl: 'https://other.example.com/v1/',
          apiKey: replacementKey,
        }),
      });
      const changedBody = await parseSuccess(
        changedWithKey,
        providerConfigurationSuccessResponseSchema,
      );
      expect(changedBody.data.baseUrl).toBe('https://other.example.com/v1');
      const replacedCiphertext = await readCiphertext(configuration.id);
      expect(replacedCiphertext).not.toBe(originalCiphertext);
      expect(cipher.decrypt(replacedCiphertext, 'analysis')).toBe(replacementKey);
    });

    it('rejects a normalized Base URL that exceeds the response contract limit', async () => {
      const rawBaseUrl = `https://api.example.com/${'é'.repeat(1024)}`;
      expect(rawBaseUrl.length).toBeLessThan(2048);

      const response = await app.request('/api/v1/providers', {
        method: 'POST',
        headers: headers(adminId, true),
        body: JSON.stringify({
          providerType: 'analysis',
          displayName: `Oversized normalized URL ${crypto.randomUUID()}`,
          baseUrl: rawBaseUrl,
          modelId: 'analysis-model',
          apiKey: 'sk-oversized-normalized-url',
        }),
      });

      expect(response.status).toBe(400);
      expect((await parseError(response)).error.code).toBe('VALIDATION_ERROR');
    });

    it('serializes concurrent activation so exactly one default remains per provider type', async () => {
      const first = await createConfiguration('analysis');
      const second = await createConfiguration('analysis');

      const responses = await Promise.all(
        Array.from({ length: 12 }, (_, index) =>
          app.request(
            `/api/v1/providers/${
              index % 2 === 0 ? first.configuration.id : second.configuration.id
            }/default`,
            { method: 'POST', headers: headers(adminId) },
          ),
        ),
      );
      for (const response of responses) {
        expect(response.status).toBe(200);
        providerConfigurationActivationSuccessResponseSchema.parse(await response.json());
      }

      const list = await listConfigurations();
      const analysisDefaults = list.data.items.filter(
        (item) => item.providerType === 'analysis' && item.isDefault,
      );
      expect(analysisDefaults).toHaveLength(1);
      expect([first.configuration.id, second.configuration.id]).toContain(
        list.data.defaults.analysis?.providerConfigurationId,
      );
      expect(list.data.defaults.analysis?.providerConfigurationId).toBe(analysisDefaults[0]?.id);

      const defaultRows = await database.db
        .select({
          providerType: providerDefault.providerType,
          providerConfigurationId: providerDefault.providerConfigurationId,
        })
        .from(providerDefault)
        .where(eq(providerDefault.providerType, 'analysis'));
      expect(defaultRows).toHaveLength(1);
      expect([first.configuration.id, second.configuration.id]).toContain(
        defaultRows[0]?.providerConfigurationId,
      );
    });

    it('treats concurrent activation of the same configuration as idempotent', async () => {
      const configuration = await createConfiguration('analysis');

      const responses = await Promise.all(
        Array.from({ length: 6 }, () =>
          app.request(`/api/v1/providers/${configuration.configuration.id}/default`, {
            method: 'POST',
            headers: headers(adminId),
          }),
        ),
      );
      const bodies = await Promise.all(
        responses.map(async (response) => {
          expect(response.status).toBe(200);
          return providerConfigurationActivationSuccessResponseSchema.parse(await response.json());
        }),
      );

      expect(bodies.filter((body) => body.data.changed)).toHaveLength(1);
      expect(new Set(bodies.map((body) => body.data.default.providerConfigurationId))).toEqual(
        new Set([configuration.configuration.id]),
      );

      const list = await listConfigurations();
      expect(
        list.data.items.filter((item) => item.providerType === 'analysis' && item.isDefault),
      ).toHaveLength(1);
    });
  });
}
