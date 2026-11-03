import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { SupportOverviewWorkspace } from "@/components/support-overview-workspace";

export default function SupportOverviewPage() {
  return (
    <AuthenticatedWorkspace kind="support">
      <SupportOverviewWorkspace />
    </AuthenticatedWorkspace>
  );
}
