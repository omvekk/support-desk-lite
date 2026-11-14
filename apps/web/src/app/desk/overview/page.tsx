import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { SupportOverviewWorkspace } from "@/features/overview/components/support-overview-workspace";

export default function SupportOverviewPage() {
  return (
    <AuthenticatedWorkspace kind="support">
      <SupportOverviewWorkspace />
    </AuthenticatedWorkspace>
  );
}
