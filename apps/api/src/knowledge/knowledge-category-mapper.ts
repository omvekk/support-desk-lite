import type { KnowledgeCategory } from '@repo/contracts';

export function mapKnowledgeCategoryRow(
  row: {
    id: string;
    name: string;
    createdAt: Date;
    updatedAt: Date;
  },
  referenceCount: number,
): KnowledgeCategory {
  return {
    id: row.id,
    name: row.name,
    referenceCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
