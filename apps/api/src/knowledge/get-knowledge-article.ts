import type { CurrentUser } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { and, eq, isNotNull } from 'drizzle-orm';

import {
  mapKnowledgeArticleManagement,
  mapKnowledgeArticleReading,
} from './knowledge-article-mapper.js';

export type GetKnowledgeArticleResult =
  | { status: 'found'; article: ReturnType<typeof mapKnowledgeArticleManagement> }
  | { status: 'found_reading'; article: NonNullable<ReturnType<typeof mapKnowledgeArticleReading>> }
  | { status: 'not_found' }
  | { status: 'forbidden' };

export async function getKnowledgeArticle(
  database: DatabaseClient['db'],
  articleId: string,
  currentUser: CurrentUser,
  options: { presentation?: 'management' | 'reading' } = {},
): Promise<GetKnowledgeArticleResult> {
  if (currentUser.role === 'admin') {
    const [row] = await database
      .select()
      .from(knowledgeArticle)
      .where(eq(knowledgeArticle.id, articleId))
      .limit(1);
    if (!row) return { status: 'not_found' };
    if (options.presentation === 'reading') {
      if (row.publicationState !== 'published') {
        return { status: 'forbidden' };
      }
      const reading = mapKnowledgeArticleReading(row);
      if (!reading) return { status: 'forbidden' };
      return { status: 'found_reading', article: reading };
    }
    return { status: 'found', article: mapKnowledgeArticleManagement(row) };
  }

  if (currentUser.role !== 'agent') {
    return { status: 'forbidden' };
  }

  const [row] = await database
    .select()
    .from(knowledgeArticle)
    .where(
      and(
        eq(knowledgeArticle.id, articleId),
        eq(knowledgeArticle.publicationState, 'published'),
        isNotNull(knowledgeArticle.publishedTitle),
        isNotNull(knowledgeArticle.publishedBody),
        isNotNull(knowledgeArticle.publishedCategoryId),
        isNotNull(knowledgeArticle.publishedVisibility),
        isNotNull(knowledgeArticle.publishedAt),
      ),
    )
    .limit(1);

  if (!row) {
    const [hidden] = await database
      .select({ id: knowledgeArticle.id, publicationState: knowledgeArticle.publicationState })
      .from(knowledgeArticle)
      .where(eq(knowledgeArticle.id, articleId))
      .limit(1);
    if (!hidden || hidden.publicationState === 'draft' || hidden.publicationState === 'archived') {
      return { status: 'forbidden' };
    }
    return { status: 'not_found' };
  }

  const article = mapKnowledgeArticleReading(row);
  if (!article) return { status: 'forbidden' };

  return { status: 'found_reading', article };
}
