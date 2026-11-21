import { type CurrentUser, ticketIdParamsSchema } from '@repo/contracts';
import {
  account,
  createDbClient,
  embeddingActivation,
  knowledgeArticle,
  knowledgeCategory,
  knowledgeChunk,
  providerConfiguration,
  providerDefault,
  ticket,
  ticketAnalysis,
  ticketEvent,
  ticketMessage,
  user,
} from '@repo/db';
import { hashPassword } from 'better-auth/crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { activateProviderConfiguration } from '../providers/activate-provider-configuration.js';
import { createApiKeyCipher } from '../providers/api-key-cipher.js';
import { loadEmbeddingRebuildSummary } from '../providers/embedding-rebuild-summary.js';
import { purgeOversizedKnowledgeTestCategories } from '../testing/purge-oversized-knowledge-test-categories.js';
import { allDemoTicketIds, demoTicketFixtureKeys, demoTicketId } from './demo-fixture-ids.js';
import {
  demoEmbeddingActivationId,
  demoEmbeddingApiKey,
  demoEmbeddingBaseUrl,
  demoEmbeddingModelId,
  demoEmbeddingProviderConfigurationId,
  demoKnowledgeArticleFixtures,
  demoKnowledgeArticleId,
  demoKnowledgeCategoryFixtures,
  demoKnowledgeCategoryId,
} from './demo-knowledge-fixtures.js';
import { purgeDemoKnowledgeFixtures } from './purge-demo-knowledge-fixtures.js';
import { seedDemoData } from './seed.js';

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
const publicCustomerId = 'demo-customer-lin';
const privateCustomerId = 'demo-customer-isolation';

if (!testDatabaseUrl) {
  describe.skip('demo identity seed integration', () => {});
} else {
  describe('demo identity seed integration', { timeout: 40_000 }, () => {
    const database = createDbClient(testDatabaseUrl);

    beforeAll(async () => {
      await purgeDemoKnowledgeFixtures(database.db);
      await purgeOversizedKnowledgeTestCategories(database.db);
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
      await database.db.insert(ticket).values({
        id: crypto.randomUUID(),
        customerId: preservedUserId,
        subject: 'Unrelated ticket preserved by the demo seed',
        status: 'open',
        category: 'other',
        priority: 'medium',
        createdAt: now,
        customerUpdatedAt: now,
        supportUpdatedAt: now,
      });
    });

    afterAll(async () => {
      await purgeDemoKnowledgeFixtures(database.db);
      await database.db
        .delete(ticket)
        .where(inArray(ticket.customerId, [publicCustomerId, privateCustomerId]));
      await database.db.delete(ticket).where(eq(ticket.customerId, preservedUserId));
      await database.pool.query('DELETE FROM "user" WHERE id = $1', [preservedUserId]);
      await database.pool.end();
    });

    it('creates idempotent fictional workflow fixtures without deleting existing business data', async () => {
      await database.db
        .delete(ticketAnalysis)
        .where(inArray(ticketAnalysis.ticketId, allDemoTicketIds()));
      await seedDemoData(database.db, seedSecret);
      await seedDemoData(database.db, seedSecret);

      const users = await database.db
        .select({ email: user.email, role: user.role, status: user.status })
        .from(user)
        .where(inArray(user.email, [...publicDemoEmails, privateCustomerEmail]));
      const preserved = await database.db
        .select({ status: user.status })
        .from(user)
        .where(eq(user.id, preservedUserId));
      const fixtures = await database.db
        .select({
          id: ticket.id,
          customerId: ticket.customerId,
          subject: ticket.subject,
          status: ticket.status,
          category: ticket.category,
          priority: ticket.priority,
          assigneeId: ticket.assigneeId,
        })
        .from(ticket)
        .where(inArray(ticket.customerId, [publicCustomerId, privateCustomerId]));
      const fixtureTicketIds = fixtures.map((fixture) => fixture.subject);
      const messages = await database.db
        .select({ visibility: ticketMessage.visibility })
        .from(ticketMessage)
        .innerJoin(ticket, eq(ticket.id, ticketMessage.ticketId))
        .where(inArray(ticket.customerId, [publicCustomerId, privateCustomerId]));
      const events = await database.db
        .select({ type: ticketEvent.type })
        .from(ticketEvent)
        .innerJoin(ticket, eq(ticket.id, ticketEvent.ticketId))
        .where(inArray(ticket.customerId, [publicCustomerId, privateCustomerId]));
      const demoTicketIds = allDemoTicketIds();
      const analyses = await database.db
        .select({
          ticketId: ticketAnalysis.ticketId,
          status: ticketAnalysis.status,
          summary: ticketAnalysis.summary,
        })
        .from(ticketAnalysis)
        .where(inArray(ticketAnalysis.ticketId, demoTicketIds));
      const unrelatedTicket = await database.db
        .select({ subject: ticket.subject })
        .from(ticket)
        .where(eq(ticket.customerId, preservedUserId));

      expect(users).toHaveLength(5);
      expect(users.filter((entry) => entry.role === 'customer')).toHaveLength(2);
      expect(users.filter((entry) => entry.role === 'agent')).toHaveLength(2);
      expect(users.filter((entry) => entry.role === 'admin')).toHaveLength(1);
      expect(users.every((entry) => entry.status === 'active')).toBe(true);
      expect(preserved).toEqual([{ status: 'disabled' }]);
      expect(fixtures).toHaveLength(7);
      expect(
        fixtures.every(
          (fixture) => ticketIdParamsSchema.safeParse({ ticketId: fixture.id }).success,
        ),
      ).toBe(true);
      expect(fixtures.filter((fixture) => fixture.customerId === publicCustomerId)).toHaveLength(6);
      expect(fixtures.filter((fixture) => fixture.customerId === privateCustomerId)).toHaveLength(
        1,
      );
      expect(new Set(fixtures.map((fixture) => fixture.status))).toEqual(
        new Set(['open', 'in_progress', 'waiting_customer', 'resolved', 'closed']),
      );
      expect(new Set(fixtures.map((fixture) => fixture.category))).toEqual(
        new Set(['account', 'usage', 'technical', 'billing', 'feature', 'other']),
      );
      expect(new Set(fixtures.map((fixture) => fixture.priority))).toEqual(
        new Set(['low', 'medium', 'high']),
      );
      expect(fixtures.filter((fixture) => fixture.assigneeId === null)).not.toHaveLength(0);
      expect(new Set(fixtures.map((fixture) => fixture.assigneeId).filter(Boolean))).toEqual(
        new Set(['demo-agent-chen', 'demo-agent-xu']),
      );
      expect(messages.some((message) => message.visibility === 'public')).toBe(true);
      expect(messages.some((message) => message.visibility === 'internal')).toBe(true);
      expect(messages).toHaveLength(14);
      expect(events.some((event) => event.type === 'created')).toBe(true);
      expect(events.some((event) => event.type === 'assigned')).toBe(true);
      expect(events.some((event) => event.type === 'status_changed')).toBe(true);
      expect(events).toHaveLength(21);
      expect(analyses).toHaveLength(demoTicketFixtureKeys.length);
      for (const ticketId of demoTicketIds) {
        const rows = analyses.filter((analysis) => analysis.ticketId === ticketId);
        expect(rows).toHaveLength(1);
        const expectedStatus = ticketId === demoTicketId('recovery-email') ? 'failed' : 'completed';
        expect(rows[0]?.status).toBe(expectedStatus);
        expect(rows[0]?.summary).toBeTruthy();
      }
      expect(unrelatedTicket).toEqual([{ subject: 'Unrelated ticket preserved by the demo seed' }]);
      expect(fixtureTicketIds).toHaveLength(new Set(fixtureTicketIds).size);

      const categories = await database.db
        .select({ id: knowledgeCategory.id, name: knowledgeCategory.name })
        .from(knowledgeCategory)
        .where(
          inArray(
            knowledgeCategory.id,
            demoKnowledgeCategoryFixtures.map((category) => demoKnowledgeCategoryId(category.key)),
          ),
        );
      expect(categories).toHaveLength(demoKnowledgeCategoryFixtures.length);

      const articles = await database.db
        .select({
          id: knowledgeArticle.id,
          publicationState: knowledgeArticle.publicationState,
          draftVisibility: knowledgeArticle.draftVisibility,
          publishedVisibility: knowledgeArticle.publishedVisibility,
          indexState: knowledgeArticle.indexState,
        })
        .from(knowledgeArticle)
        .where(
          inArray(
            knowledgeArticle.id,
            demoKnowledgeArticleFixtures.map((article) => demoKnowledgeArticleId(article.key)),
          ),
        );
      expect(articles).toHaveLength(demoKnowledgeArticleFixtures.length);
      expect(new Set(articles.map((article) => article.publicationState))).toEqual(
        new Set(['draft', 'published', 'archived']),
      );
      expect(new Set(articles.map((article) => article.draftVisibility))).toEqual(
        new Set(['public', 'internal']),
      );
      for (const fixture of demoKnowledgeArticleFixtures) {
        const article = articles.find((row) => row.id === demoKnowledgeArticleId(fixture.key));
        expect(article?.indexState ?? null).toBe(fixture.indexState ?? null);
      }

      const indexedChunks = await database.db
        .select({ id: knowledgeChunk.id })
        .from(knowledgeChunk)
        .where(
          inArray(
            knowledgeChunk.articleId,
            demoKnowledgeArticleFixtures
              .filter((article) => article.indexState === 'available')
              .map((article) => demoKnowledgeArticleId(article.key)),
          ),
        );
      expect(indexedChunks.length).toBeGreaterThan(0);

      const replyStates = await database.db
        .select({ replyStatus: ticketAnalysis.replyStatus })
        .from(ticketAnalysis)
        .where(inArray(ticketAnalysis.ticketId, demoTicketIds));
      expect(new Set(replyStates.map((entry) => entry.replyStatus))).toEqual(
        new Set(['ready', 'not_started', 'insufficient_knowledge', 'failed']),
      );
    });

    it('preserves an Admin-selected Embedding default when the demo seed runs again', async () => {
      await seedDemoData(database.db, seedSecret);
      const adminConfigurationId = crypto.randomUUID();
      const adminActivationId = crypto.randomUUID();
      const cipher = createApiKeyCipher(Buffer.alloc(32, 17));
      const seededAt = new Date(Date.UTC(2026, 10, 20, 8, 0));

      try {
        await database.db.insert(providerConfiguration).values({
          id: adminConfigurationId,
          providerType: 'embedding',
          displayName: 'Admin selected embedding',
          baseUrl: 'https://admin-embedding.example.test/v1',
          modelId: 'admin-embedding-model',
          apiKeyEncrypted: cipher.encrypt('sk-admin-embedding', 'embedding'),
          requestDimensions: false,
          createdAt: seededAt,
          updatedAt: seededAt,
        });
        await database.db.insert(embeddingActivation).values({
          id: adminActivationId,
          providerConfigurationId: adminConfigurationId,
          modelId: 'admin-embedding-model',
          baseUrl: 'https://admin-embedding.example.test/v1',
          requestDimensions: false,
          activatedAt: seededAt,
        });
        await database.db
          .update(providerDefault)
          .set({
            providerConfigurationId: adminConfigurationId,
            embeddingActivationId: adminActivationId,
            updatedAt: seededAt,
          })
          .where(eq(providerDefault.providerType, 'embedding'));

        await seedDemoData(database.db, seedSecret);

        const [embeddingDefault] = await database.db
          .select({
            providerConfigurationId: providerDefault.providerConfigurationId,
            embeddingActivationId: providerDefault.embeddingActivationId,
          })
          .from(providerDefault)
          .where(eq(providerDefault.providerType, 'embedding'))
          .limit(1);
        expect(embeddingDefault).toEqual({
          providerConfigurationId: adminConfigurationId,
          embeddingActivationId: adminActivationId,
        });

        const rebuild = await loadEmbeddingRebuildSummary(database.db);
        expect(rebuild).toMatchObject({
          activationId: adminActivationId,
          providerConfigurationId: adminConfigurationId,
          status: 'empty',
          totalArticles: 0,
        });
      } finally {
        await database.db
          .update(providerDefault)
          .set({ providerConfigurationId: null, embeddingActivationId: null })
          .where(eq(providerDefault.providerType, 'embedding'));
        await database.db
          .delete(embeddingActivation)
          .where(eq(embeddingActivation.id, adminActivationId));
        await database.db
          .delete(providerConfiguration)
          .where(eq(providerConfiguration.id, adminConfigurationId));
      }
    });

    it('serializes seed and a concurrent Admin activation without deadlocking', async () => {
      // Start from the state the finding describes: the demo configuration
      // exists, its fixed activation is missing, and an Admin-selected default
      // points at a different configuration. Seed and activation therefore have
      // to acquire the demo configuration and the default row in one order; the
      // previous order crossed here and PostgreSQL reported 40P01.
      await purgeDemoKnowledgeFixtures(database.db);
      await database.db
        .delete(providerDefault)
        .where(eq(providerDefault.providerType, 'embedding'));

      const priorConfigurationId = crypto.randomUUID();
      const priorActivationId = crypto.randomUUID();
      const cipher = createApiKeyCipher(Buffer.alloc(32, 23));
      const seededAt = new Date(Date.UTC(2026, 10, 22, 8, 0));
      const admin: CurrentUser = {
        id: 'demo-admin',
        name: '苏芮',
        email: 'su.rui@supportdesk.example',
        role: 'admin',
        status: 'active',
      };
      let releaseSeed!: () => void;
      let markSeedPaused!: () => void;
      let adminActivationId: string | undefined;
      const seedPaused = new Promise<void>((resolve) => {
        markSeedPaused = resolve;
      });
      const seedGate = new Promise<void>((resolve) => {
        releaseSeed = resolve;
      });

      try {
        await database.db.insert(providerConfiguration).values([
          {
            id: demoEmbeddingProviderConfigurationId,
            providerType: 'embedding',
            displayName: 'Demo deterministic embedding',
            baseUrl: demoEmbeddingBaseUrl,
            modelId: demoEmbeddingModelId,
            apiKeyEncrypted: cipher.encrypt(demoEmbeddingApiKey, 'embedding'),
            requestDimensions: false,
            createdAt: seededAt,
            updatedAt: seededAt,
          },
          {
            id: priorConfigurationId,
            providerType: 'embedding',
            displayName: 'Prior Admin embedding',
            baseUrl: 'https://prior-admin-embedding.example.test/v1',
            modelId: 'prior-admin-embedding-model',
            apiKeyEncrypted: cipher.encrypt('sk-prior-admin-embedding', 'embedding'),
            requestDimensions: false,
            createdAt: seededAt,
            updatedAt: seededAt,
          },
        ]);
        await database.db.insert(embeddingActivation).values({
          id: priorActivationId,
          providerConfigurationId: priorConfigurationId,
          modelId: 'prior-admin-embedding-model',
          baseUrl: 'https://prior-admin-embedding.example.test/v1',
          requestDimensions: false,
          activatedAt: seededAt,
        });
        await database.db.insert(providerDefault).values({
          providerType: 'embedding',
          providerConfigurationId: priorConfigurationId,
          embeddingActivationId: priorActivationId,
          updatedAt: seededAt,
        });

        const seedRun = seedDemoData(database.db, seedSecret, {
          afterEmbeddingDefaultLock: async () => {
            markSeedPaused();
            await seedGate;
          },
        });
        await seedPaused;

        const activationPromise = activateProviderConfiguration(
          database.db,
          demoEmbeddingProviderConfigurationId,
          admin,
          {
            businessWritesAllowed: true,
            supportedProviderTypes: ['analysis', 'embedding'],
            apiKeyCipher: cipher,
            knowledgeIndexQueue: { add: async () => undefined },
          },
        );
        await waitForDatabaseCondition(async () => {
          const result = await database.pool.query(
            `SELECT count(*)::int AS count
               FROM pg_stat_activity
              WHERE datname = current_database()
                AND wait_event_type = 'Lock'
                AND state = 'active'
                AND query LIKE '%provider_configuration%'`,
          );
          return (result.rows[0]?.count ?? 0) > 0;
        }, 'the Admin activation to wait for the seed lock');

        releaseSeed();
        const [seedResult, activationResult] = await Promise.allSettled([
          seedRun,
          activationPromise,
        ]);
        expect(seedResult).toEqual({ status: 'fulfilled', value: undefined });
        expect(activationResult.status).toBe('fulfilled');
        if (activationResult.status !== 'fulfilled') {
          throw activationResult.reason;
        }
        const activation = activationResult.value;
        expect(activation.status).toBe('activated');
        if (activation.status !== 'activated') throw new Error('Expected an Admin activation');
        adminActivationId = activation.embeddingRebuild?.activationId ?? undefined;
        if (!adminActivationId) throw new Error('Expected the Admin activation summary');
        expect(adminActivationId).not.toBe(demoEmbeddingActivationId);

        const [embeddingDefault] = await database.db
          .select({
            providerConfigurationId: providerDefault.providerConfigurationId,
            embeddingActivationId: providerDefault.embeddingActivationId,
          })
          .from(providerDefault)
          .where(eq(providerDefault.providerType, 'embedding'))
          .limit(1);
        expect(embeddingDefault).toEqual({
          providerConfigurationId: demoEmbeddingProviderConfigurationId,
          embeddingActivationId: adminActivationId,
        });

        const [fixedActivation] = await database.db
          .select({ id: embeddingActivation.id })
          .from(embeddingActivation)
          .where(eq(embeddingActivation.id, demoEmbeddingActivationId))
          .limit(1);
        expect(fixedActivation).toEqual({ id: demoEmbeddingActivationId });

        const rebuild = await loadEmbeddingRebuildSummary(database.db);
        expect(rebuild).toMatchObject({
          activationId: adminActivationId,
          providerConfigurationId: demoEmbeddingProviderConfigurationId,
          superseded: false,
        });

        // The Admin selected the demo configuration itself; a later seed must
        // keep that activation instead of replacing it with the fixed demo one.
        await seedDemoData(database.db, seedSecret);
        const [preservedDefault] = await database.db
          .select({
            providerConfigurationId: providerDefault.providerConfigurationId,
            embeddingActivationId: providerDefault.embeddingActivationId,
          })
          .from(providerDefault)
          .where(eq(providerDefault.providerType, 'embedding'))
          .limit(1);
        expect(preservedDefault).toEqual({
          providerConfigurationId: demoEmbeddingProviderConfigurationId,
          embeddingActivationId: adminActivationId,
        });

        const stillUsable = await database.pool.query<{ value: number }>('SELECT 1 AS value');
        expect(stillUsable.rows[0]?.value).toBe(1);
      } finally {
        releaseSeed();
        await database.db
          .update(providerDefault)
          .set({ providerConfigurationId: null, embeddingActivationId: null })
          .where(eq(providerDefault.providerType, 'embedding'));
        if (adminActivationId) {
          await database.db
            .update(knowledgeArticle)
            .set({ indexActivationId: null })
            .where(eq(knowledgeArticle.indexActivationId, adminActivationId));
          await database.db
            .delete(embeddingActivation)
            .where(eq(embeddingActivation.id, adminActivationId));
        }
        await database.db
          .delete(embeddingActivation)
          .where(eq(embeddingActivation.id, priorActivationId));
        await database.db
          .delete(providerConfiguration)
          .where(eq(providerConfiguration.id, priorConfigurationId));
      }
    });

    async function waitForDatabaseCondition(
      condition: () => Promise<boolean>,
      description: string,
    ) {
      for (let attempt = 0; attempt < 200; attempt += 1) {
        if (await condition()) return;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      throw new Error(`Timed out waiting for ${description}`);
    }
  });
}
