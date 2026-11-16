import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { KnowledgeCategoryManagementWorkspace } from "@/features/knowledge/components/knowledge-category-management-workspace";

export default function KnowledgeCategoriesPage() {
  return (
    <AuthenticatedWorkspace kind="support">
      <KnowledgeCategoryManagementWorkspace />
    </AuthenticatedWorkspace>
  );
}
