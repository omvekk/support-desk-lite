import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { AgentManagementBreadcrumb } from "@/features/agents/components/agent-management-breadcrumb";
import { AgentManagementWorkspace } from "@/features/agents/components/agent-management-workspace";

export default function AgentManagementPage() {
  return (
    <AuthenticatedWorkspace
      breadcrumb={<AgentManagementBreadcrumb />}
      kind="support"
    >
      <AgentManagementWorkspace />
    </AuthenticatedWorkspace>
  );
}
