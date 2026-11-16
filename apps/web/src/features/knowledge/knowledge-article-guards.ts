import type {
  KnowledgeArticleDetail,
  KnowledgeArticleManagement,
  KnowledgeArticleReading,
} from "@repo/contracts";

export function isKnowledgeArticleManagement(
  article: KnowledgeArticleDetail,
): article is KnowledgeArticleManagement {
  return "draft" in article;
}

export function isKnowledgeArticleReading(
  article: KnowledgeArticleDetail,
): article is KnowledgeArticleReading {
  return "draft" in article === false;
}
