import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeArticlesListWorkspace } from "@/features/knowledge/components/knowledge-articles-list-workspace";

export default function KnowledgeArticlesPage() {
  return (
    <AuthenticatedWorkspace kind="support">
      <KnowledgeArticlesListWorkspace />
    </AuthenticatedWorkspace>
  );
}
