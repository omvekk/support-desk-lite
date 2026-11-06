import { Suspense } from "react";
import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import {
  TicketDetailLoading,
  TicketDetailWorkspace,
} from "@/features/tickets/components/detail/ticket-detail-workspace";

export default function CustomerTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  return (
    <AuthenticatedWorkspace kind="customer">
      <Suspense fallback={<TicketDetailLoading />}>
        <ResolvedCustomerTicketDetail params={params} />
      </Suspense>
    </AuthenticatedWorkspace>
  );
}

async function ResolvedCustomerTicketDetail({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const { ticketId } = await params;

  return <TicketDetailWorkspace kind="customer" ticketId={ticketId} />;
}
