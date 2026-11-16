import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeArticleEditorWorkspace } from "@/features/knowledge/components/knowledge-article-editor-workspace";

export default async function EditKnowledgeArticlePage({
  params,
}: {
  params: Promise<{ articleId: string }>;
}) {
  const { articleId } = await params;
  return (
    <AuthenticatedWorkspace kind="support">
      <KnowledgeArticleEditorWorkspace articleId={articleId} />
    </AuthenticatedWorkspace>
  );
}
