import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeArticleEditorWorkspace } from "@/features/knowledge/components/knowledge-article-editor-workspace";
import { KnowledgeBreadcrumb } from "@/features/knowledge/components/knowledge-breadcrumb";

export default function NewKnowledgeArticlePage() {
  return (
    <AuthenticatedWorkspace breadcrumb={<KnowledgeBreadcrumb />} kind="support">
      <KnowledgeArticleEditorWorkspace />
    </AuthenticatedWorkspace>
  );
}
