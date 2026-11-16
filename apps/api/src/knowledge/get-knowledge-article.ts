import type { CurrentUser } from '@repo/contracts';
import { type DatabaseClient, knowledgeArticle } from '@repo/db';
import { eq } from 'drizzle-orm';
import { mapKnowledgeArticleManagement } from './knowledge-article-mapper.js';

export type GetKnowledgeArticleResult =
  | { status: 'found'; article: ReturnType<typeof mapKnowledgeArticleManagement> }
  | { status: 'not_found' }
  | { status: 'forbidden' };

export async function getKnowledgeArticle(
  database: DatabaseClient['db'],
  articleId: string,
  currentUser: CurrentUser,
): Promise<GetKnowledgeArticleResult> {
  const [row] = await database
    .select()
    .from(knowledgeArticle)
    .where(eq(knowledgeArticle.id, articleId))
    .limit(1);
  if (!row) return { status: 'not_found' };

  if (currentUser.role !== 'admin') {
    return { status: 'forbidden' };
  }

  return { status: 'found', article: mapKnowledgeArticleManagement(row) };
}
