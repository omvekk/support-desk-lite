import type { KnowledgePublicationState } from '@repo/contracts';
import { knowledgeArticle } from '@repo/db';
import { and, eq, ilike, isNotNull, or, type SQL } from 'drizzle-orm';
import { escapeLikePattern } from '../database/escape-like-pattern.js';

export type WorkingContentPublicationState = Extract<
  KnowledgePublicationState,
  'draft' | 'archived'
>;

export function isWorkingContentPublicationState(
  state: KnowledgePublicationState | undefined,
): state is WorkingContentPublicationState {
  return state === 'draft' || state === 'archived';
}

export function publishedReadableCondition(): SQL {
  return and(
    eq(knowledgeArticle.publicationState, 'published'),
    isNotNull(knowledgeArticle.publishedTitle),
    isNotNull(knowledgeArticle.publishedCategoryId),
    isNotNull(knowledgeArticle.publishedVisibility),
    isNotNull(knowledgeArticle.publishedAt),
  ) as SQL;
}

export function publishedKeywordCondition(search: string): SQL {
  const pattern = `%${escapeLikePattern(search)}%`;
  return or(
    ilike(knowledgeArticle.publishedTitle, pattern),
    ilike(knowledgeArticle.publishedBody, pattern),
  ) as SQL;
}

export function workingKeywordCondition(search: string): SQL {
  const pattern = `%${escapeLikePattern(search)}%`;
  return or(
    ilike(knowledgeArticle.draftTitle, pattern),
    ilike(knowledgeArticle.draftBody, pattern),
  ) as SQL;
}

export function publishedBrowseConditions(options: {
  search?: string | undefined;
  categoryId?: string | undefined;
}): SQL[] {
  const clauses: SQL[] = [publishedReadableCondition()];
  if (options.categoryId) {
    clauses.push(eq(knowledgeArticle.publishedCategoryId, options.categoryId));
  }
  if (options.search) {
    clauses.push(publishedKeywordCondition(options.search));
  }
  return clauses;
}

export function workingContentBrowseConditions(options: {
  state: WorkingContentPublicationState;
  search?: string | undefined;
  categoryId?: string | undefined;
}): SQL[] {
  const clauses: SQL[] = [eq(knowledgeArticle.publicationState, options.state)];
  if (options.categoryId) {
    clauses.push(eq(knowledgeArticle.draftCategoryId, options.categoryId));
  }
  if (options.search) {
    clauses.push(workingKeywordCondition(options.search));
  }
  return clauses;
}
