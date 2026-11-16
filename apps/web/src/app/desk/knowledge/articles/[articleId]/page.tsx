import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeArticleReadWorkspace } from "@/features/knowledge/components/knowledge-article-read-workspace";

type PageProps = { params: Promise<{ articleId: string }> };

export default async function KnowledgeArticleReadPage({ params }: PageProps) {
  const { articleId } = await params;
  return (
    <AuthenticatedWorkspace kind="support">
      <KnowledgeArticleReadWorkspace articleId={articleId} />
    </AuthenticatedWorkspace>
  );
}
