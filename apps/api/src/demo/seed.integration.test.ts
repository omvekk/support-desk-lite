import {
  type CurrentUser,
  currentUserSchema,
  knowledgeArticleDetailSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
  ticketIdParamsSchema,
  ticketListSuccessResponseSchema,
  ticketMessagesSuccessResponseSchema,
} from '@repo/contracts';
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
  userAccountStatus,
} from '@repo/db';
import { hashPassword } from 'better-auth/crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createDeterministicKnowledgeEmbedder } from '../knowledge/embedding.js';
import { retrieveEligiblePublicKnowledgeChunks } from '../knowledge/retrieve-public-knowledge-chunks.js';
import { createApiKeyCipher } from '../providers/api-key-cipher.js';
import { loadEmbeddingRebuildSummary } from '../providers/embedding-rebuild-summary.js';
import { purgeOversizedKnowledgeTestCategories } from '../testing/purge-oversized-knowledge-test-categories.js';
import { demoAnalysisProviderConfigurationId } from './demo-analysis-provider-fixture.js';
import { allDemoTicketIds, demoTicketFixtureKeys, demoTicketId } from './demo-fixture-ids.js';
import {
  demoEmbeddingActivationId,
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
  'bob.harper@northwind.example',
];
const privateCustomerEmail = 'isolation.customer@northwind.example';
const disabledAgentEmail = 'demo.disabled-agent@supportdesk.example';
const publicCustomerId = 'demo-customer-lin';
const bobCustomerId = 'demo-customer-bob';
const bobTicketSubject = 'The billing contact missed the API key rotation notice';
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
        banned: true,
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
        .where(inArray(ticket.customerId, [publicCustomerId, privateCustomerId, bobCustomerId]));
      await database.db.delete(ticket).where(eq(ticket.customerId, preservedUserId));
      await database.pool.query('DELETE FROM "user" WHERE id = $1', [preservedUserId]);
      await database.pool.end();
    });

    it('creates idempotent fictional workflow fixtures without deleting existing business data', async () => {
      await database.db
        .delete(ticketAnalysis)
        .where(inArray(ticketAnalysis.ticketId, allDemoTicketIds()));
      await seedDemoData(database.db, seedSecret);
      const [disabledAgentBeforeReseed] = await database.db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, disabledAgentEmail));
      if (!disabledAgentBeforeReseed) {
        throw new Error('The disabled Demo Agent was not created by the first seed.');
      }
      await database.db
        .update(user)
        .set({ banned: false })
        .where(eq(user.id, disabledAgentBeforeReseed.id));
      await seedDemoData(database.db, seedSecret);

      const users = await database.db
        .select({ id: user.id, email: user.email, role: user.role, status: userAccountStatus })
        .from(user)
        .where(
          inArray(user.email, [...publicDemoEmails, privateCustomerEmail, disabledAgentEmail]),
        );
      const preserved = await database.db
        .select({ status: userAccountStatus })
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

      expect(users).toHaveLength(7);
      expect(users.filter((entry) => entry.role === 'customer')).toHaveLength(3);
      expect(users.filter((entry) => entry.email === 'bob.harper@northwind.example')).toEqual([
        {
          id: bobCustomerId,
          email: 'bob.harper@northwind.example',
          role: 'customer',
          status: 'active',
        },
      ]);
      expect(users.filter((entry) => entry.role === 'agent')).toHaveLength(3);
      expect(users.filter((entry) => entry.role === 'admin')).toHaveLength(1);
      expect(users.find((entry) => entry.email === disabledAgentEmail)).toEqual({
        id: disabledAgentBeforeReseed.id,
        email: disabledAgentEmail,
        role: 'agent',
        status: 'disabled',
      });
      expect(publicDemoEmails).not.toContain(disabledAgentEmail);
      expect(
        users
          .filter((entry) => entry.email !== disabledAgentEmail)
          .every((entry) => entry.status === 'active'),
      ).toBe(true);
      expect(preserved).toEqual([{ status: 'disabled' }]);
      expect(fixtures).toHaveLength(10);
      expect(
        fixtures.every(
          (fixture) => ticketIdParamsSchema.safeParse({ ticketId: fixture.id }).success,
        ),
      ).toBe(true);
      expect(fixtures.filter((fixture) => fixture.customerId === publicCustomerId)).toHaveLength(9);
      expect(fixtures.filter((fixture) => fixture.customerId === privateCustomerId)).toHaveLength(
        1,
      );
      const bobTickets = await database.db
        .select({
          id: ticket.id,
          subject: ticket.subject,
          assigneeId: ticket.assigneeId,
        })
        .from(ticket)
        .where(eq(ticket.customerId, bobCustomerId));
      expect(bobTickets).toEqual([
        {
          id: demoTicketId('api-key-rotation-notice'),
          subject: bobTicketSubject,
          assigneeId: null,
        },
      ]);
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
      expect(messages).toHaveLength(22);
      expect(events.some((event) => event.type === 'created')).toBe(true);
      expect(events.some((event) => event.type === 'assigned')).toBe(true);
      expect(events.some((event) => event.type === 'status_changed')).toBe(true);
      expect(events).toHaveLength(29);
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
      expect(
        fixtures.filter((fixture) => fixture.subject === '成员邀请邮件一直进入垃圾箱'),
      ).toHaveLength(1);
      expect(
        fixtures.filter(
          (fixture) => fixture.subject === 'Webhook retries are delivering the same event twice',
        ),
      ).toHaveLength(1);
      expect(
        fixtures.filter(
          (fixture) => fixture.subject === 'Monthly invoice PDF times out after the company rename',
        ),
      ).toHaveLength(1);
      expect(
        fixtures.filter(
          (fixture) => fixture.subject === 'SSO sign-in fails until the metadata URL is refreshed',
        ),
      ).toHaveLength(1);

      const englishAnalysis = analyses.find(
        (analysis) => analysis.ticketId === demoTicketId('webhook-retry-duplicates'),
      );
      const preservedChineseAnalysis = analyses.find(
        (analysis) => analysis.ticketId === demoTicketId('csv-encoding'),
      );
      expect(englishAnalysis?.summary).toBe(
        'The staging receiver is seeing the same payment event twice after it returns 503 during a restart.',
      );
      expect(englishAnalysis?.summary).not.toContain('客户反馈');
      expect(preservedChineseAnalysis?.summary).toBe(
        '客户反馈：从活动报表导出 CSV 后，Excel 里的中文列名显示为乱码，UTF-8 工具中看起来正常。',
      );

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

      const webhookArticle = demoKnowledgeArticleFixtures.find(
        (article) => article.key === 'webhook-retry-duplicate-delivery',
      );
      const invoiceArticle = demoKnowledgeArticleFixtures.find(
        (article) => article.key === 'invoice-pdf-after-rename',
      );
      expect(webhookArticle?.sections.map((section) => section.sectionContext)).toEqual([
        'Webhook retries and duplicate delivery > Delivery',
        'Webhook retries and duplicate delivery > Duplicates',
      ]);
      expect(invoiceArticle?.sections.map((section) => section.sectionContext)).toEqual([
        'Invoice PDFs after a billing profile rename > Profile',
        'Invoice PDFs after a billing profile rename > PDF',
      ]);
      for (const section of [
        ...(webhookArticle?.sections ?? []),
        ...(invoiceArticle?.sections ?? []),
      ]) {
        expect(section.content.startsWith(`${section.sectionContext}\n\n`)).toBe(true);
      }

      const englishPublicChunks = await database.db
        .select({
          sectionContext: knowledgeChunk.sectionContext,
          content: knowledgeChunk.content,
        })
        .from(knowledgeChunk)
        .where(
          eq(knowledgeChunk.articleId, demoKnowledgeArticleId('webhook-retry-duplicate-delivery')),
        )
        .orderBy(knowledgeChunk.ordinal);
      expect(englishPublicChunks.map((chunk) => chunk.sectionContext)).toEqual(
        webhookArticle?.sections.map((section) => section.sectionContext),
      );
      expect(englishPublicChunks.map((chunk) => chunk.content)).toEqual(
        webhookArticle?.sections.map((section) => section.content),
      );
      const englishInvoiceChunks = await database.db
        .select({
          sectionContext: knowledgeChunk.sectionContext,
          content: knowledgeChunk.content,
        })
        .from(knowledgeChunk)
        .where(eq(knowledgeChunk.articleId, demoKnowledgeArticleId('invoice-pdf-after-rename')))
        .orderBy(knowledgeChunk.ordinal);
      expect(englishInvoiceChunks.map((chunk) => chunk.sectionContext)).toEqual(
        invoiceArticle?.sections.map((section) => section.sectionContext),
      );
      expect(englishInvoiceChunks.map((chunk) => chunk.content)).toEqual(
        invoiceArticle?.sections.map((section) => section.content),
      );
      const internalChunks = await database.db
        .select({ id: knowledgeChunk.id })
        .from(knowledgeChunk)
        .where(
          eq(knowledgeChunk.articleId, demoKnowledgeArticleId('webhook-retry-operator-notes')),
        );
      expect(internalChunks).toHaveLength(0);
      const [chineseExportChunk] = await database.db
        .select({
          sectionContext: knowledgeChunk.sectionContext,
          content: knowledgeChunk.content,
        })
        .from(knowledgeChunk)
        .where(eq(knowledgeChunk.articleId, demoKnowledgeArticleId('csv-utf8-export')))
        .orderBy(knowledgeChunk.ordinal)
        .limit(1);
      expect(chineseExportChunk?.sectionContext).toBe('报表与导出');
      const embed = createDeterministicKnowledgeEmbedder();
      const englishChunks = [...englishPublicChunks, ...englishInvoiceChunks];
      const [chineseQueryEmbedding, ...englishQueryEmbeddings] = await embed([
        `${chineseExportChunk?.sectionContext ?? ''}\n${chineseExportChunk?.content ?? ''}`,
        ...englishChunks.map((chunk) => chunk.content),
      ]);
      expect(chineseQueryEmbedding).toBeTruthy();
      const chineseRetrieved = await retrieveEligiblePublicKnowledgeChunks(
        { db: database.db },
        demoEmbeddingActivationId,
        chineseQueryEmbedding ?? [],
      );
      expect(chineseRetrieved.some((chunk) => chunk.content === chineseExportChunk?.content)).toBe(
        true,
      );
      expect(englishQueryEmbeddings).toHaveLength(englishChunks.length);
      for (const [index, chunk] of englishChunks.entries()) {
        const queryEmbedding = englishQueryEmbeddings[index];
        expect(queryEmbedding).toBeTruthy();
        const retrieved = await retrieveEligiblePublicKnowledgeChunks(
          { db: database.db },
          demoEmbeddingActivationId,
          queryEmbedding ?? [],
        );
        expect(retrieved.some((row) => row.content === chunk.content)).toBe(true);
        expect(retrieved.some((row) => row.content.includes('Staff-only checklist'))).toBe(false);
      }

      const replyStates = await database.db
        .select({ replyStatus: ticketAnalysis.replyStatus })
        .from(ticketAnalysis)
        .where(inArray(ticketAnalysis.ticketId, demoTicketIds));
      expect(new Set(replyStates.map((entry) => entry.replyStatus))).toEqual(
        new Set(['ready', 'not_started', 'insufficient_knowledge', 'failed']),
      );

      const analysisProviderSamples = await database.db
        .select({
          id: providerConfiguration.id,
          providerType: providerConfiguration.providerType,
          apiKeyEncrypted: providerConfiguration.apiKeyEncrypted,
        })
        .from(providerConfiguration)
        .where(eq(providerConfiguration.id, demoAnalysisProviderConfigurationId));
      const analysisDefaults = await database.db
        .select({ providerConfigurationId: providerDefault.providerConfigurationId })
        .from(providerDefault)
        .where(eq(providerDefault.providerType, 'analysis'));

      expect(analysisProviderSamples).toHaveLength(1);
      expect(analysisProviderSamples[0]?.providerType).toBe('analysis');
      expect(analysisProviderSamples[0]?.apiKeyEncrypted).toMatch(/^v1\./);
      expect(analysisProviderSamples[0]?.apiKeyEncrypted).not.toContain(
        'demo-synthetic-analysis-key',
      );
      expect(
        analysisDefaults.every(
          (entry) => entry.providerConfigurationId !== demoAnalysisProviderConfigurationId,
        ),
      ).toBe(true);
    });

    it('shows English demo tickets, knowledge, and preset analysis within each public role', async () => {
      await seedDemoData(database.db, seedSecret);
      const identities = await database.db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: userAccountStatus,
        })
        .from(user)
        .where(
          inArray(user.id, [
            'demo-customer-lin',
            'demo-customer-bob',
            'demo-agent-chen',
            'demo-agent-xu',
            'demo-admin',
          ]),
        );
      const usersById = new Map(identities.map((identity) => [identity.id, identity]));
      const requireUser = (id: string): CurrentUser => {
        const identity = usersById.get(id);
        const parsed = identity ? currentUserSchema.safeParse(identity) : null;
        if (!parsed?.success || parsed.data.status !== 'active') {
          throw new Error(`Demo account ${id} was not available for a role-scoped read.`);
        }
        return parsed.data;
      };
      const app = createApp(
        'http://localhost:3410',
        async () => new Response(null, { status: 404 }),
        async (request) => {
          const id = request.headers.get('x-demo-user');
          return id ? requireUser(id) : null;
        },
        { database: database.db, businessWritesAllowed: true },
      );

      async function readTicket(userId: string, fixtureKey: string) {
        return app.request(`/api/v1/tickets/${demoTicketId(fixtureKey)}`, {
          headers: { 'x-demo-user': userId },
        });
      }

      async function readMessages(userId: string, fixtureKey: string) {
        const response = await app.request(`/api/v1/tickets/${demoTicketId(fixtureKey)}/messages`, {
          headers: { 'x-demo-user': userId },
        });
        expect(response.status).toBe(200);
        return ticketMessagesSuccessResponseSchema.parse(await response.json()).data.messages;
      }

      const customerWebhook = await readTicket('demo-customer-lin', 'webhook-retry-duplicates');
      expect(customerWebhook.status).toBe(200);
      const customerWebhookBody = ticketDetailSuccessResponseSchema.parse(
        await customerWebhook.json(),
      );
      expect(customerWebhookBody.data.viewerRole).toBe('customer');
      expect(customerWebhookBody.data.ticket.subject).toBe(
        'Webhook retries are delivering the same event twice',
      );
      expect(JSON.stringify(customerWebhookBody.data)).not.toContain('signing secret');
      expect(JSON.stringify(customerWebhookBody.data)).not.toContain('exponential backoff');
      const customerMessages = await readMessages('demo-customer-lin', 'webhook-retry-duplicates');
      expect(customerMessages.map((message) => message.body)).toEqual([
        'Our staging receiver returns 503 while it restarts. The same payment.captured event then arrives a second time a few minutes later. Production has not shown this yet.',
        'I am comparing the two deliveries against their event IDs and will reply with what the delivery log shows.',
      ]);
      expect(customerMessages.some((message) => 'visibility' in message)).toBe(false);

      const hiddenPrivateTicket = await readTicket('demo-customer-lin', 'recovery-email');
      expect(hiddenPrivateTicket.status).toBe(404);

      const bobList = await app.request('/api/v1/tickets?page=1&pageSize=10', {
        headers: { 'x-demo-user': bobCustomerId },
      });
      expect(bobList.status).toBe(200);
      const bobListBody = ticketListSuccessResponseSchema.parse(await bobList.json());
      expect(bobListBody.data.viewerRole).toBe('customer');
      if (bobListBody.data.viewerRole !== 'customer') {
        throw new Error('Bob must receive the customer ticket list.');
      }
      expect(bobListBody.data.items.map((item) => item.subject)).toEqual([bobTicketSubject]);
      expect(bobListBody.data.pagination.totalItems).toBe(1);
      const bobOwnTicket = await readTicket(bobCustomerId, 'api-key-rotation-notice');
      expect(bobOwnTicket.status).toBe(200);
      const bobOwnBody = ticketDetailSuccessResponseSchema.parse(await bobOwnTicket.json());
      expect(bobOwnBody.data.ticket.subject).toBe(bobTicketSubject);
      expect(JSON.stringify(bobOwnBody.data)).not.toContain('客户反馈');
      const bobMessages = await readMessages(bobCustomerId, 'api-key-rotation-notice');
      expect(bobMessages.map((message) => message.body)).toEqual([
        'The rotation notice for our production API key went to an old billing alias. The key still works, but the next notice should reach the billing contact on this account.',
        'I updated the billing contact on the account. The next rotation notice will go to this address.',
      ]);
      expect((await readTicket(bobCustomerId, 'webhook-retry-duplicates')).status).toBe(404);
      expect((await readTicket(bobCustomerId, 'recovery-email')).status).toBe(404);
      expect((await readTicket('demo-customer-lin', 'api-key-rotation-notice')).status).toBe(404);
      expect((await readTicket('demo-agent-chen', 'api-key-rotation-notice')).status).toBe(404);

      const chenWebhook = await readTicket('demo-agent-chen', 'webhook-retry-duplicates');
      expect(chenWebhook.status).toBe(200);
      const chenWebhookBody = ticketDetailSuccessResponseSchema.parse(await chenWebhook.json());
      if (chenWebhookBody.data.viewerRole === 'customer') {
        throw new Error('The assigned agent must receive the staff ticket detail.');
      }
      expect(chenWebhookBody.data.analysis?.basic.status).toBe('completed');
      if (chenWebhookBody.data.analysis?.basic.status !== 'completed') {
        throw new Error('The preset English analysis summary was not readable.');
      }
      expect(chenWebhookBody.data.analysis.basic.summary).toBe(
        'The staging receiver is seeing the same payment event twice after it returns 503 during a restart.',
      );
      expect(chenWebhookBody.data.analysis.reply).toEqual({
        status: 'ready',
        suggestedReply:
          'A 5xx response schedules up to three webhook retries with exponential backoff. Compare the event ID and delivery time on both requests; a matching ID means the second call is a retry, not a new event.',
      });
      const chenMessages = await readMessages('demo-agent-chen', 'webhook-retry-duplicates');
      expect(chenMessages).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            body: "Ask for both delivery timestamps and the event ID. Do not paste the customer's signing secret into this note.",
            visibility: 'internal',
          }),
        ]),
      );
      expect((await readTicket('demo-agent-chen', 'invoice-pdf-timeout')).status).toBe(404);
      expect((await readTicket('demo-agent-chen', 'sso-metadata-refresh')).status).toBe(404);

      const xuInvoice = await readTicket('demo-agent-xu', 'invoice-pdf-timeout');
      expect(xuInvoice.status).toBe(200);
      const xuInvoiceBody = ticketDetailSuccessResponseSchema.parse(await xuInvoice.json());
      expect(xuInvoiceBody.data.ticket.subject).toBe(
        'Monthly invoice PDF times out after the company rename',
      );
      expect((await readTicket('demo-agent-xu', 'webhook-retry-duplicates')).status).toBe(404);

      const adminUnassigned = await readTicket('demo-admin', 'sso-metadata-refresh');
      expect(adminUnassigned.status).toBe(200);
      const adminUnassignedBody = ticketDetailSuccessResponseSchema.parse(
        await adminUnassigned.json(),
      );
      if (adminUnassignedBody.data.viewerRole !== 'admin') {
        throw new Error('Admin must receive the staff ticket detail for the unassigned ticket.');
      }
      expect(adminUnassignedBody.data.ticket.assigneeId).toBeNull();
      expect(adminUnassignedBody.data.analysis?.reply).toMatchObject({
        status: 'ready',
        suggestedReply:
          'Thanks for the report. An admin will check that the metadata URL is reachable and returns a SAML metadata document, then follow up on this ticket.',
      });
      const adminMessages = await readMessages('demo-admin', 'sso-metadata-refresh');
      expect(adminMessages.map((message) => message.body)).toContain(
        'Visible to staff only. Check whether the metadata URL returns application/samlmetadata+xml before assigning this ticket.',
      );
      const customerSsoMessages = await readMessages('demo-customer-lin', 'sso-metadata-refresh');
      expect(customerSsoMessages.map((message) => message.body).join('\n')).not.toContain(
        'samlmetadata',
      );

      const customerArticle = await app.request(
        `/api/v1/knowledge/articles/${demoKnowledgeArticleId('webhook-retry-duplicate-delivery')}`,
        { headers: { 'x-demo-user': 'demo-customer-lin' } },
      );
      expect(customerArticle.status).toBe(403);

      for (const userId of ['demo-agent-chen', 'demo-admin'] as const) {
        const article = await app.request(
          `/api/v1/knowledge/articles/${demoKnowledgeArticleId('webhook-retry-duplicate-delivery')}`,
          { headers: { 'x-demo-user': userId } },
        );
        expect(article.status).toBe(200);
        const articleBody = knowledgeArticleDetailSuccessResponseSchema.parse(await article.json());
        if (!('published' in articleBody.data) || articleBody.data.published === null) {
          throw new Error('The English public article was not returned for reading.');
        }
        expect(articleBody.data.published.title).toBe('Webhook retries and duplicate delivery');
        expect(articleBody.data.published.visibility).toBe('public');
        expect(articleBody.data.published.body).toContain('same event ID');

        const internalArticle = await app.request(
          `/api/v1/knowledge/articles/${demoKnowledgeArticleId('webhook-retry-operator-notes')}`,
          { headers: { 'x-demo-user': userId } },
        );
        expect(internalArticle.status).toBe(200);
        const internalBody = knowledgeArticleDetailSuccessResponseSchema.parse(
          await internalArticle.json(),
        );
        if (!('published' in internalBody.data) || internalBody.data.published === null) {
          throw new Error('The English internal article was not returned for reading.');
        }
        expect(internalBody.data.published.visibility).toBe('internal');
        expect(internalBody.data.published.body).toContain('Do not send this checklist');
      }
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
  });
}
