import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeBreadcrumb } from "@/features/knowledge/components/knowledge-breadcrumb";
import { KnowledgeCategoryManagementWorkspace } from "@/features/knowledge/components/knowledge-category-management-workspace";

export default function KnowledgeCategoriesPage() {
  return (
    <AuthenticatedWorkspace breadcrumb={<KnowledgeBreadcrumb />} kind="support">
      <KnowledgeCategoryManagementWorkspace />
    </AuthenticatedWorkspace>
  );
}
