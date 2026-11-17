import type {
  KnowledgeArticleArchiveRequest,
  KnowledgeArticleCreateRequest,
  KnowledgeArticleDraftUpdateRequest,
  KnowledgeArticleIndexRetryRequest,
  KnowledgeArticleManagement,
  KnowledgeArticleManagementList,
  KnowledgeArticlePublishRequest,
  KnowledgeArticleRestoreRequest,
  KnowledgeArticleStaffList,
  KnowledgeCategory,
  KnowledgeCategoryCreateRequest,
  KnowledgeCategoryList,
  KnowledgeCategoryUpdateRequest,
} from "@repo/contracts";
import {
  knowledgeArticleDetailSuccessResponseSchema,
  knowledgeArticleManagementListSuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
  knowledgeArticleStaffListSuccessResponseSchema,
  knowledgeCategoryDeleteSuccessResponseSchema,
  knowledgeCategoryListSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
} from "@repo/contracts";
import type { KnowledgeArticleListRequest } from "@/features/knowledge/knowledge-article-list-request";
import { requestWithApiClient } from "@/lib/api/http-client";

function buildKnowledgeArticleListQuery(request: KnowledgeArticleListRequest) {
  return {
    page: String(request.page),
    pageSize: String(request.pageSize),
    publicationState: request.publicationState,
    ...(request.search ? { search: request.search } : {}),
    ...(request.categoryId ? { categoryId: request.categoryId } : {}),
  };
}

export function fetchKnowledgeCategories(
  baseUrl: string,
  signal?: AbortSignal,
) {
  return requestWithApiClient<KnowledgeCategoryList>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.categories.$get(
        {},
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    knowledgeCategoryListSuccessResponseSchema,
  );
}

export function createKnowledgeCategory(
  baseUrl: string,
  body: KnowledgeCategoryCreateRequest,
) {
  return requestWithApiClient<KnowledgeCategory>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.categories.$post(
        { json: body },
        { init: { credentials: "include" } },
      ),
    knowledgeCategorySuccessResponseSchema,
  );
}

export function updateKnowledgeCategory(
  baseUrl: string,
  categoryId: string,
  body: KnowledgeCategoryUpdateRequest,
) {
  return requestWithApiClient<KnowledgeCategory>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.categories[":categoryId"].$patch(
        { param: { categoryId }, json: body },
        { init: { credentials: "include" } },
      ),
    knowledgeCategorySuccessResponseSchema,
  );
}

export function deleteKnowledgeCategory(baseUrl: string, categoryId: string) {
  return requestWithApiClient<{ id: string }>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.categories[":categoryId"].$delete(
        { param: { categoryId } },
        { init: { credentials: "include" } },
      ),
    knowledgeCategoryDeleteSuccessResponseSchema,
  );
}

export function fetchKnowledgeArticlesForAdmin(
  baseUrl: string,
  request: KnowledgeArticleListRequest,
  signal?: AbortSignal,
) {
  return requestWithApiClient<KnowledgeArticleManagementList>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles.$get(
        { query: buildKnowledgeArticleListQuery(request) },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    knowledgeArticleManagementListSuccessResponseSchema,
  );
}

export function fetchKnowledgeArticlesForStaff(
  baseUrl: string,
  request: KnowledgeArticleListRequest,
  signal?: AbortSignal,
) {
  return requestWithApiClient<KnowledgeArticleStaffList>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles.$get(
        { query: buildKnowledgeArticleListQuery(request) },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    knowledgeArticleStaffListSuccessResponseSchema,
  );
}

export function fetchKnowledgeArticle(
  baseUrl: string,
  articleId: string,
  signal?: AbortSignal,
  presentation?: "management" | "reading",
) {
  return requestWithApiClient(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles[":articleId"].$get(
        {
          param: { articleId },
          query: presentation ? { presentation } : {},
        },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    knowledgeArticleDetailSuccessResponseSchema,
  );
}

export function createKnowledgeArticle(
  baseUrl: string,
  body: KnowledgeArticleCreateRequest,
) {
  return requestWithApiClient<KnowledgeArticleManagement>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles.$post(
        { json: body },
        { init: { credentials: "include" } },
      ),
    knowledgeArticleManagementSuccessResponseSchema,
  );
}

export function updateKnowledgeArticleDraft(
  baseUrl: string,
  articleId: string,
  body: KnowledgeArticleDraftUpdateRequest,
) {
  return requestWithApiClient<KnowledgeArticleManagement>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles[":articleId"].draft.$patch(
        { param: { articleId }, json: body },
        { init: { credentials: "include" } },
      ),
    knowledgeArticleManagementSuccessResponseSchema,
  );
}

export function publishKnowledgeArticle(
  baseUrl: string,
  articleId: string,
  body: KnowledgeArticlePublishRequest,
) {
  return requestWithApiClient<KnowledgeArticleManagement>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles[":articleId"].publish.$post(
        { param: { articleId }, json: body },
        { init: { credentials: "include" } },
      ),
    knowledgeArticleManagementSuccessResponseSchema,
  );
}

export function retryKnowledgeArticleIndex(
  baseUrl: string,
  articleId: string,
  body: KnowledgeArticleIndexRetryRequest,
) {
  return requestWithApiClient<KnowledgeArticleManagement>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles[":articleId"]["index-submissions"].$post(
        { param: { articleId }, json: body },
        { init: { credentials: "include" } },
      ),
    knowledgeArticleManagementSuccessResponseSchema,
  );
}

export function archiveKnowledgeArticle(
  baseUrl: string,
  articleId: string,
  body: KnowledgeArticleArchiveRequest,
) {
  return requestWithApiClient<KnowledgeArticleManagement>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles[":articleId"].archive.$post(
        { param: { articleId }, json: body },
        { init: { credentials: "include" } },
      ),
    knowledgeArticleManagementSuccessResponseSchema,
  );
}

export function restoreKnowledgeArticle(
  baseUrl: string,
  articleId: string,
  body: KnowledgeArticleRestoreRequest,
) {
  return requestWithApiClient<KnowledgeArticleManagement>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles[":articleId"].restore.$post(
        { param: { articleId }, json: body },
        { init: { credentials: "include" } },
      ),
    knowledgeArticleManagementSuccessResponseSchema,
  );
}
