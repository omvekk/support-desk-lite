import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { AiAssistantBreadcrumb } from "@/features/ai-assistant/components/ai-assistant-breadcrumb";
import { VectorSettingsWorkspace } from "@/features/ai-assistant/components/vector-settings-workspace";

export default function AiVectorSettingsPage() {
  return (
    <AuthenticatedWorkspace
      breadcrumb={<AiAssistantBreadcrumb />}
      kind="support"
    >
      <VectorSettingsWorkspace />
    </AuthenticatedWorkspace>
  );
}
