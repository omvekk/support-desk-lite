import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import { TicketDetailWorkspace } from "@/components/ticket-detail-workspace";

export default async function CustomerTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const { ticketId } = await params;
  return (
    <AuthenticatedWorkspace kind="customer">
      <TicketDetailWorkspace kind="customer" ticketId={ticketId} />
    </AuthenticatedWorkspace>
  );
}
