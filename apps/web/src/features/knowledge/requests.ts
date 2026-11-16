import type {
  KnowledgeArticleCreateRequest,
  KnowledgeArticleDraftUpdateRequest,
  KnowledgeArticleManagement,
  KnowledgeArticleManagementList,
  KnowledgeCategory,
  KnowledgeCategoryCreateRequest,
  KnowledgeCategoryList,
  KnowledgeCategoryUpdateRequest,
} from "@repo/contracts";
import {
  knowledgeArticleManagementListSuccessResponseSchema,
  knowledgeArticleManagementSuccessResponseSchema,
  knowledgeCategoryDeleteSuccessResponseSchema,
  knowledgeCategoryListSuccessResponseSchema,
  knowledgeCategorySuccessResponseSchema,
} from "@repo/contracts";
import { requestWithApiClient } from "@/lib/api/http-client";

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

export function fetchKnowledgeArticles(baseUrl: string, signal?: AbortSignal) {
  return requestWithApiClient<KnowledgeArticleManagementList>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles.$get(
        { query: {} },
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

export function fetchKnowledgeArticle(
  baseUrl: string,
  articleId: string,
  signal?: AbortSignal,
) {
  return requestWithApiClient<KnowledgeArticleManagement>(
    baseUrl,
    (client) =>
      client.api.v1.knowledge.articles[":articleId"].$get(
        { param: { articleId } },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    knowledgeArticleManagementSuccessResponseSchema,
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
