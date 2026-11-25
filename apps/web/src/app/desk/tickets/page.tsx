import { Suspense } from "react";
import { AuthenticatedWorkspace } from "@/components/authenticated-workspace";
import {
  TicketListWorkspace,
  TicketListWorkspaceLoading,
} from "@/features/tickets/components/list/ticket-list-workspace";

export default function SupportTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ assigneeId?: string | string[] }>;
}) {
  return (
    <AuthenticatedWorkspace kind="support">
      <Suspense fallback={<TicketListWorkspaceLoading />}>
        <ResolvedSupportTicketsPage searchParams={searchParams} />
      </Suspense>
    </AuthenticatedWorkspace>
  );
}

async function ResolvedSupportTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ assigneeId?: string | string[] }>;
}) {
  const query = await searchParams;
  const initialAssigneeId =
    query.assigneeId === "unassigned" ? "unassigned" : null;

  return (
    <TicketListWorkspace
      customer={false}
      initialAssigneeId={initialAssigneeId}
    />
  );
}
