import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeArticlesListWorkspace } from "@/features/knowledge/components/knowledge-articles-list-workspace";
import { KnowledgeBreadcrumb } from "@/features/knowledge/components/knowledge-breadcrumb";

export default function KnowledgeArticlesPage() {
  return (
    <AuthenticatedWorkspace breadcrumb={<KnowledgeBreadcrumb />} kind="support">
      <KnowledgeArticlesListWorkspace />
    </AuthenticatedWorkspace>
  );
}
