import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { TicketListWorkspace } from "@/features/tickets/components/list/ticket-list-workspace";

export default async function SupportTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ assigneeId?: string | string[] }>;
}) {
  const query = await searchParams;
  const initialAssigneeId =
    query.assigneeId === "unassigned" ? "unassigned" : null;
  return (
    <AuthenticatedWorkspace kind="support">
      <TicketListWorkspace
        customer={false}
        initialAssigneeId={initialAssigneeId}
      />
    </AuthenticatedWorkspace>
  );
}
