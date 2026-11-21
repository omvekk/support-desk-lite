import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { AiAssistantBreadcrumb } from "@/features/ai-assistant/components/ai-assistant-breadcrumb";
import { AnalysisSettingsWorkspace } from "@/features/ai-assistant/components/analysis-settings-workspace";

export default function AiAnalysisSettingsPage() {
  return (
    <AuthenticatedWorkspace
      breadcrumb={<AiAssistantBreadcrumb />}
      kind="support"
    >
      <AnalysisSettingsWorkspace />
    </AuthenticatedWorkspace>
  );
}
