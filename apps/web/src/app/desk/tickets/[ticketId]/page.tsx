import { Suspense } from "react";
import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import {
  TicketDetailLoading,
  TicketDetailWorkspace,
} from "@/features/tickets/components/ticket-detail-workspace";

export default function StaffTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  return (
    <AuthenticatedWorkspace kind="support">
      <Suspense fallback={<TicketDetailLoading />}>
        <ResolvedStaffTicketDetail params={params} />
      </Suspense>
    </AuthenticatedWorkspace>
  );
}

async function ResolvedStaffTicketDetail({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const { ticketId } = await params;

  return <TicketDetailWorkspace kind="support" ticketId={ticketId} />;
}
