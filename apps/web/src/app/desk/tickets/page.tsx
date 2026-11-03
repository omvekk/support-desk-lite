import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { TicketListWorkspace } from "@/components/ticket-list-workspace";

export default function SupportTicketsPage() {
  return (
    <AuthenticatedWorkspace kind="support">
      <TicketListWorkspace customer={false} />
    </AuthenticatedWorkspace>
  );
}
