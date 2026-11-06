import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { TicketListWorkspace } from "@/features/tickets/components/list/ticket-list-workspace";

export default function CustomerTicketsPage() {
  return (
    <AuthenticatedWorkspace kind="customer">
      <TicketListWorkspace customer />
    </AuthenticatedWorkspace>
  );
}
