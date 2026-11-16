import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeArticleEditorWorkspace } from "@/features/knowledge/components/knowledge-article-editor-workspace";

export default function NewKnowledgeArticlePage() {
  return (
    <AuthenticatedWorkspace kind="support">
      <KnowledgeArticleEditorWorkspace />
    </AuthenticatedWorkspace>
  );
}
