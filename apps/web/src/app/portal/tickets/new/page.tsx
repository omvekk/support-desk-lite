import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { TicketCreateWorkspace } from "@/features/tickets/components/ticket-create-workspace";

export default function NewCustomerTicketPage() {
  return (
    <AuthenticatedWorkspace kind="customer">
      <TicketCreateWorkspace />
    </AuthenticatedWorkspace>
  );
}
