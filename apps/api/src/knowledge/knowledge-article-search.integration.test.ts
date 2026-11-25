import {
  type CurrentUser,
  knowledgeArticleManagementListSuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
  knowledgeArticleStaffListSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
} from '@repo/contracts';
import {
  createDbClient,
  knowledgeArticle,
  knowledgeCategory,
  user,
  userAccountStatus,
} from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { purgeDemoKnowledgeFixtures } from '../demo/purge-demo-knowledge-fixtures.js';
import { purgeOversizedKnowledgeTestCategories } from '../testing/purge-oversized-knowledge-test-categories.js';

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
const webOrigin = 'http://localhost:3410';

if (!testDatabaseUrl) {
  describe.skip('knowledge article keyword search integration', () => {});
} else {
  describe('knowledge article keyword search integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const agentId = `kb-08-agent-${suffix}`;
    const adminId = `kb-08-admin-${suffix}`;
    const fixtures: CurrentUser[] = [
      {
        id: agentId,
        name: 'KB 08 Agent',
        email: `kb-08-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: adminId,
        name: 'KB 08 Admin',
        email: `kb-08-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
    ];
    const createdCategoryIds: string[] = [];
    const createdArticleIds: string[] = [];
    let categoryRefund = '';
    let categoryBilling = '';

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-kb-08-user');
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
      return record as CurrentUser;
    };

    const app = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: true,
      },
    );
    const readOnlyApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: database.db,
        businessWritesAllowed: false,
      },
    );

    beforeAll(async () => {
      await purgeOversizedKnowledgeTestCategories(database.db);
      await purgeDemoKnowledgeFixtures(database.db);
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

    afterAll(async () => {
      if (createdArticleIds.length > 0) {
        await database.db
          .delete(knowledgeArticle)
          .where(inArray(knowledgeArticle.id, createdArticleIds));
      }
      if (createdCategoryIds.length > 0) {
        await database.db
          .delete(knowledgeCategory)
          .where(inArray(knowledgeCategory.id, createdCategoryIds));
      }
      await database.db.delete(user).where(
        inArray(
          user.id,
          fixtures.map((fixture) => fixture.id),
        ),
      );
    });

    async function parseSuccess<T>(response: Response, schema: { parse: (value: unknown) => T }) {
      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
      const json = await response.json();
      return schema.parse(json);
    }

    async function createCategory(name: string) {
      const created = await app.request('/api/v1/knowledge/categories', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-08-user': adminId,
        },
        body: JSON.stringify({ name }),
      });
      const body = await parseSuccess(created, knowledgeCategorySuccessResponseSchema);
      createdCategoryIds.push(body.data.id);
      return body.data.id;
    }

    async function createDraft(input: { title: string; body: string; categoryId: string }) {
      const created = await app.request('/api/v1/knowledge/articles', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-08-user': adminId,
        },
        body: JSON.stringify({ ...input, visibility: 'internal' }),
      });
      const body = await parseSuccess(created, knowledgeArticleManagementSuccessResponseSchema);
      createdArticleIds.push(body.data.id);
      return body.data.id;
    }

    async function publishArticle(articleId: string) {
      const row = await database.db
        .select({ editVersion: knowledgeArticle.editVersion })
        .from(knowledgeArticle)
        .where(eq(knowledgeArticle.id, articleId))
        .limit(1);
      const version = row[0]?.editVersion ?? 1;
      await app.request(`/api/v1/knowledge/articles/${articleId}/publish`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-08-user': adminId,
        },
        body: JSON.stringify({ expectedEditVersion: version }),
      });
    }

    async function updateDraft(
      articleId: string,
      input: { title: string; body: string; categoryId: string },
    ) {
      const row = await database.db
        .select({ editVersion: knowledgeArticle.editVersion })
        .from(knowledgeArticle)
        .where(eq(knowledgeArticle.id, articleId))
        .limit(1);
      const response = await app.request(`/api/v1/knowledge/articles/${articleId}/draft`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-kb-08-user': adminId,
        },
        body: JSON.stringify({
          ...input,
          visibility: 'internal',
          expectedEditVersion: row[0]?.editVersion ?? 1,
        }),
      });
      const body = await parseSuccess(response, knowledgeArticleManagementSuccessResponseSchema);
      return body.data;
    }

    async function archiveArticle(articleId: string) {
      const row = await database.db
        .select({ editVersion: knowledgeArticle.editVersion })
        .from(knowledgeArticle)
        .where(eq(knowledgeArticle.id, articleId))
        .limit(1);
      const response = await app.request(`/api/v1/knowledge/articles/${articleId}/archive`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-kb-08-user': adminId,
        },
        body: JSON.stringify({ expectedEditVersion: row[0]?.editVersion ?? 1 }),
      });
      return parseSuccess(response, knowledgeArticleManagementSuccessResponseSchema);
    }

    async function getAdminList(query: string) {
      const response = await app.request(`/api/v1/knowledge/articles?${query}`, {
        headers: { 'x-kb-08-user': adminId },
      });
      return parseSuccess(response, knowledgeArticleManagementListSuccessResponseSchema);
    }

    it('filters published articles by keyword, category, pagination and literal wildcards', async () => {
      const scopeToken = `kb08-${suffix.slice(0, 8)}`;
      categoryRefund = await createCategory(`Refund-${suffix.slice(0, 6)}`);
      categoryBilling = await createCategory(`Billing-${suffix.slice(0, 6)}`);

      const refundArticle = await createDraft({
        title: `Refund timeline ${scopeToken}`,
        body: 'Seven business days after approval',
        categoryId: categoryRefund,
      });
      await publishArticle(refundArticle);

      const literalArticle = await createDraft({
        title: `50% off path_clear ${scopeToken}`,
        body: 'Literal percent underscore backslash \\ match',
        categoryId: categoryBilling,
      });
      await publishArticle(literalArticle);

      const secretDraft = await createDraft({
        title: 'Hidden draft only keyword',
        body: 'secret-draft-token',
        categoryId: categoryRefund,
      });
      expect(secretDraft).toBeTruthy();

      const agentKeyword = await app.request(
        '/api/v1/knowledge/articles?search=timeline&page=1&pageSize=10',
        { headers: { 'x-kb-08-user': agentId } },
      );
      const keywordBody = await parseSuccess(
        agentKeyword,
        knowledgeArticleStaffListSuccessResponseSchema,
      );
      expect(keywordBody.data.pagination.totalItems).toBe(1);
      expect(keywordBody.data.items[0]?.title).toBe(`Refund timeline ${scopeToken}`);

      const agentCategory = await app.request(
        `/api/v1/knowledge/articles?categoryId=${categoryBilling}&page=1&pageSize=10`,
        { headers: { 'x-kb-08-user': agentId } },
      );
      const categoryBody = await parseSuccess(
        agentCategory,
        knowledgeArticleStaffListSuccessResponseSchema,
      );
      expect(categoryBody.data.pagination.totalItems).toBe(1);
      expect(categoryBody.data.items[0]?.title).toBe(`50% off path_clear ${scopeToken}`);

      const agentLiteral = await app.request(
        '/api/v1/knowledge/articles?search=50%25%20off%20path_clear&page=1&pageSize=10',
        { headers: { 'x-kb-08-user': agentId } },
      );
      const literalBody = await parseSuccess(
        agentLiteral,
        knowledgeArticleStaffListSuccessResponseSchema,
      );
      expect(literalBody.data.pagination.totalItems).toBe(1);

      const agentDraftKeyword = await app.request(
        '/api/v1/knowledge/articles?search=secret-draft-token',
        { headers: { 'x-kb-08-user': agentId } },
      );
      const draftKeywordBody = await parseSuccess(
        agentDraftKeyword,
        knowledgeArticleStaffListSuccessResponseSchema,
      );
      expect(draftKeywordBody.data.pagination.totalItems).toBe(0);

      const combined = await app.request(
        `/api/v1/knowledge/articles?search=timeline&categoryId=${categoryBilling}&page=1&pageSize=10`,
        { headers: { 'x-kb-08-user': agentId } },
      );
      const combinedBody = await parseSuccess(
        combined,
        knowledgeArticleStaffListSuccessResponseSchema,
      );
      expect(combinedBody.data.pagination.totalItems).toBe(0);

      const pageOne = await app.request(
        `/api/v1/knowledge/articles?search=${encodeURIComponent(scopeToken)}&page=1&pageSize=1`,
        { headers: { 'x-kb-08-user': agentId } },
      );
      const pageOneBody = await parseSuccess(
        pageOne,
        knowledgeArticleStaffListSuccessResponseSchema,
      );
      expect(pageOneBody.data.pagination.totalItems).toBe(2);
      expect(pageOneBody.data.pagination.totalPages).toBe(2);
      expect(pageOneBody.data.items).toHaveLength(1);
      expect(pageOneBody.data.items[0]?.title).toContain(scopeToken);
    });

    it('combines explicit publication states with keyword, category and pagination totals', async () => {
      const scopeToken = `kb08state-${suffix.slice(0, 8)}`;
      const publishedCategory = await createCategory(`Published-${suffix.slice(0, 6)}`);
      const workingCategory = await createCategory(`Working-${suffix.slice(0, 6)}`);

      const publishedId = await createDraft({
        title: `Published title ${scopeToken}`,
        body: `Current only body ${scopeToken}`,
        categoryId: publishedCategory,
      });
      await publishArticle(publishedId);
      const secondPublishedId = await createDraft({
        title: `Second published ${scopeToken}`,
        body: `Second published body ${scopeToken}`,
        categoryId: publishedCategory,
      });
      await publishArticle(secondPublishedId);

      const publishedWithWorkingChanges = await updateDraft(publishedId, {
        title: `Working revision title ${scopeToken}`,
        body: `Working revision body ${scopeToken}`,
        categoryId: workingCategory,
      });
      expect(publishedWithWorkingChanges.publicationState).toBe('published');

      const draftId = await createDraft({
        title: `Draft 100%_ ${scopeToken}`,
        body: `Draft body ${scopeToken}`,
        categoryId: workingCategory,
      });
      expect(draftId).toBeTruthy();

      const archivedId = await createDraft({
        title: `Archived published ${scopeToken}`,
        body: `Archived published body ${scopeToken}`,
        categoryId: publishedCategory,
      });
      await publishArticle(archivedId);
      await updateDraft(archivedId, {
        title: `Archived working ${scopeToken}`,
        body: `Archived working body ${scopeToken}`,
        categoryId: workingCategory,
      });
      const archived = await archiveArticle(archivedId);
      expect(archived.data.publicationState).toBe('archived');

      const publishedPage = await getAdminList(
        `publicationState=published&search=${encodeURIComponent(scopeToken)}&page=1&pageSize=1`,
      );
      expect(publishedPage.data.pagination.totalItems).toBe(2);
      expect(publishedPage.data.pagination.totalPages).toBe(2);
      expect(publishedPage.data.items).toHaveLength(1);
      const firstPublished = publishedPage.data.items[0];
      expect(firstPublished?.publicationState).toBe('published');
      expect(firstPublished?.title).toContain('published');
      expect(firstPublished?.title).not.toContain('Working revision');

      const publishedWorkingContent = await getAdminList(
        `publicationState=published&search=${encodeURIComponent('Working revision body')}`,
      );
      expect(publishedWorkingContent.data.pagination.totalItems).toBe(0);

      const publishedCurrentContent = await getAdminList(
        `publicationState=published&search=${encodeURIComponent('Current only body')}`,
      );
      expect(publishedCurrentContent.data.pagination.totalItems).toBe(1);
      expect(publishedCurrentContent.data.items[0]?.title).toBe(`Published title ${scopeToken}`);
      expect(publishedCurrentContent.data.items[0]?.categoryId).toBe(publishedCategory);
      expect(publishedCurrentContent.data.items[0]?.excerpt).toContain('Current only body');

      const publishedWorkingCategory = await getAdminList(
        `publicationState=published&categoryId=${workingCategory}`,
      );
      expect(publishedWorkingCategory.data.items.some((item) => item.id === publishedId)).toBe(
        false,
      );

      const publishedSavedDraftIsNotDraft = await getAdminList(
        `publicationState=draft&search=${encodeURIComponent(scopeToken)}`,
      );
      expect(publishedSavedDraftIsNotDraft.data.items.some((item) => item.id === publishedId)).toBe(
        false,
      );

      const draftPage = await getAdminList(
        `publicationState=draft&search=${encodeURIComponent(scopeToken)}&page=1&pageSize=10`,
      );
      expect(draftPage.data.pagination.totalItems).toBe(1);
      expect(draftPage.data.items[0]?.id).toBe(draftId);
      expect(draftPage.data.items[0]?.title).toBe(`Draft 100%_ ${scopeToken}`);
      expect(draftPage.data.items[0]?.categoryId).toBe(workingCategory);

      const draftLiteralWildcard = await getAdminList(
        `publicationState=draft&search=${encodeURIComponent('100%_')}`,
      );
      expect(draftLiteralWildcard.data.pagination.totalItems).toBe(1);
      expect(draftLiteralWildcard.data.items[0]?.id).toBe(draftId);

      const draftByCategory = await getAdminList(
        `publicationState=draft&categoryId=${workingCategory}&page=1&pageSize=1`,
      );
      expect(draftByCategory.data.pagination.totalItems).toBe(1);
      expect(draftByCategory.data.pagination.totalPages).toBe(1);
      expect(draftByCategory.data.items[0]?.id).toBe(draftId);

      const readOnlyDraft = await readOnlyApp.request(
        `/api/v1/knowledge/articles?publicationState=draft&search=${encodeURIComponent(scopeToken)}&page=1&pageSize=10`,
        { headers: { 'x-kb-08-user': adminId } },
      );
      const readOnlyDraftBody = await parseSuccess(
        readOnlyDraft,
        knowledgeArticleManagementListSuccessResponseSchema,
      );
      expect(readOnlyDraftBody.data.pagination.totalItems).toBe(1);
      expect(readOnlyDraftBody.data.items[0]?.id).toBe(draftId);

      const archivedWorkingContent = await getAdminList(
        `publicationState=archived&search=${encodeURIComponent('Archived working body')}`,
      );
      expect(archivedWorkingContent.data.pagination.totalItems).toBe(1);
      expect(archivedWorkingContent.data.items[0]?.id).toBe(archivedId);
      expect(archivedWorkingContent.data.items[0]?.title).toBe(`Archived working ${scopeToken}`);
      expect(archivedWorkingContent.data.items[0]?.categoryId).toBe(workingCategory);
      expect(archivedWorkingContent.data.items[0]?.excerpt).toContain('Archived working body');

      const archivedPublishedContent = await getAdminList(
        `publicationState=archived&search=${encodeURIComponent('Archived published body')}`,
      );
      expect(archivedPublishedContent.data.pagination.totalItems).toBe(0);

      const archivedByCategory = await getAdminList(
        `publicationState=archived&categoryId=${workingCategory}&page=1&pageSize=1`,
      );
      expect(archivedByCategory.data.pagination.totalItems).toBe(1);
      expect(archivedByCategory.data.pagination.totalPages).toBe(1);
      expect(archivedByCategory.data.items[0]?.id).toBe(archivedId);

      const omittedState = await getAdminList(
        `search=${encodeURIComponent(scopeToken)}&page=1&pageSize=10`,
      );
      expect(omittedState.data.pagination.totalItems).toBe(2);

      const defaultManagement = await getAdminList('page=1&pageSize=50');
      const managedDraft = defaultManagement.data.items.find((item) => item.id === draftId);
      const managedPublished = defaultManagement.data.items.find((item) => item.id === publishedId);
      const managedArchived = defaultManagement.data.items.find((item) => item.id === archivedId);
      expect(managedDraft?.publicationState).toBe('draft');
      expect(managedDraft?.title).toBe(`Draft 100%_ ${scopeToken}`);
      expect(managedPublished?.publicationState).toBe('published');
      expect(managedPublished?.title).toBe(`Working revision title ${scopeToken}`);
      expect(managedPublished?.categoryId).toBe(workingCategory);
      expect(managedArchived?.publicationState).toBe('archived');
      expect(managedArchived?.title).toBe(`Archived working ${scopeToken}`);

      const forbiddenDraft = await app.request(
        '/api/v1/knowledge/articles?publicationState=draft',
        { headers: { 'x-kb-08-user': agentId } },
      );
      expect(forbiddenDraft.status).toBe(403);
      const forbiddenBody = (await forbiddenDraft.json()) as {
        error?: { code?: string };
      };
      expect(forbiddenBody.error?.code).toBe('FORBIDDEN');

      const unknownState = await app.request(
        '/api/v1/knowledge/articles?publicationState=unknown',
        { headers: { 'x-kb-08-user': adminId } },
      );
      expect(unknownState.status).toBe(400);
      const unknownBody = (await unknownState.json()) as {
        error?: { code?: string };
      };
      expect(unknownBody.error?.code).toBe('VALIDATION_ERROR');
    });
  });
}
