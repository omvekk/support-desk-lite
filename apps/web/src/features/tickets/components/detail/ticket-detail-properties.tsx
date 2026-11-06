"use client";

import type {
  TicketAssignableAgents,
  TicketDetail,
  TicketStatus,
} from "@repo/contracts";
import { useTranslations } from "next-intl";
import {
  actionErrorMessage,
  assignmentErrorMessage,
  fieldErrorMessage,
} from "./ticket-detail-errors";
import type { TicketDetailAccess } from "./ticket-detail-permissions";
import { TicketPropertyAssignee } from "./ticket-property-assignee";
import { TicketPropertyCategory } from "./ticket-property-category";
import {
  TicketCustomerRow,
  TicketNumberRow,
  TicketTimestamps,
} from "./ticket-property-metadata";
import { TicketPropertyPriority } from "./ticket-property-priority";
import { TicketPropertyStatus } from "./ticket-property-status";
import type { useTicketFieldActions } from "./use-ticket-field-actions";

type FieldActions = ReturnType<typeof useTicketFieldActions>;

/**
 * Composes the property rows for both audiences. Field mutation objects stay
 * visible here so pending/error feedback remains attached to its control.
 */
export function TicketDetailProperties({
  detail,
  locale,
  access,
  writesAllowed,
  statusChoices,
  statusSaving,
  statusError,
  onStatusChange,
  assignableAgents,
  assignableAgentsPending,
  assignableAgentsError,
  fieldActions,
}: {
  detail: TicketDetail;
  locale: string;
  access: TicketDetailAccess;
  writesAllowed: boolean;
  statusChoices: TicketStatus[];
  statusSaving: boolean;
  statusError: unknown;
  onStatusChange: (next: TicketStatus) => void;
  assignableAgents: TicketAssignableAgents | undefined;
  assignableAgentsPending: boolean;
  assignableAgentsError: boolean;
  fieldActions: FieldActions;
}) {
  const t = useTranslations("tickets");
  const ticket = detail.ticket;
  const { customerView, staffData, staffAnalysis, canUpdateFields } = access;
  const analysisStatus = staffAnalysis?.status ?? null;
  const statusRow = (
    <TicketPropertyStatus
      canChange={access.canChangeStatus}
      choices={statusChoices}
      customerView={customerView}
      errorMessage={statusError ? actionErrorMessage(t, statusError) : null}
      isSaving={statusSaving}
      onSelect={onStatusChange}
      status={ticket.status}
    />
  );
  const categoryRow = (
    <TicketPropertyCategory
      analysisStatus={analysisStatus}
      analysisValue={fieldActions.categoryAnalysisSuggestion}
      confirmed={staffData?.categoryManuallyConfirmed ?? false}
      editable={Boolean(staffData && canUpdateFields)}
      errorMessage={
        fieldActions.categoryMutation.error
          ? fieldErrorMessage(t, fieldActions.categoryMutation.error)
          : null
      }
      isSaving={fieldActions.categoryMutation.isPending}
      onConfirm={fieldActions.confirmCategory}
      onDraftChange={fieldActions.setPendingCategory}
      pendingValue={fieldActions.pendingCategory}
      showFieldState={Boolean(staffData)}
      ticketStatus={ticket.status}
      value={ticket.category}
    />
  );
  const assigneeRow = (
    <TicketPropertyAssignee
      agents={assignableAgents?.agents ?? []}
      agentsError={assignableAgentsError}
      agentsPending={assignableAgentsPending}
      assigneeId={staffData?.assigneeId ?? null}
      assigneeName={staffData?.assigneeName ?? ticket.assigneeName}
      canAssign={Boolean(
        staffData &&
          detail.viewerRole === "admin" &&
          writesAllowed &&
          ticket.status !== "closed",
      )}
      customerView={customerView}
      errorMessage={
        fieldActions.assignmentMutation.error
          ? assignmentErrorMessage(t, fieldActions.assignmentMutation.error)
          : null
      }
      hasCurrentAssigneeOption={fieldActions.hasCurrentAssigneeOption}
      isSaving={fieldActions.assignmentMutation.isPending}
      onChange={fieldActions.assign}
      selectedAssigneeId={fieldActions.selectedAssigneeId}
    />
  );

  if (customerView) {
    return (
      <>
        <TicketNumberRow number={ticket.number} />
        {statusRow}
        {categoryRow}
        {assigneeRow}
        <TicketTimestamps customerView locale={locale} ticket={ticket} />
      </>
    );
  }

  if (!staffData) return null;

  return (
    <>
      {statusRow}
      {categoryRow}
      <TicketPropertyPriority
        analysisStatus={analysisStatus}
        analysisValue={fieldActions.priorityAnalysisSuggestion}
        confirmed={staffData.priorityManuallyConfirmed}
        editable={canUpdateFields}
        errorMessage={
          fieldActions.priorityMutation.error
            ? fieldErrorMessage(t, fieldActions.priorityMutation.error)
            : null
        }
        isSaving={fieldActions.priorityMutation.isPending}
        onConfirm={fieldActions.confirmPriority}
        onDraftChange={fieldActions.setPendingPriority}
        pendingValue={fieldActions.pendingPriority}
        showFieldState
        ticketStatus={ticket.status}
        value={staffData.priority}
      />
      {assigneeRow}
      <TicketCustomerRow customerName={staffData.customerName} />
      <TicketNumberRow number={ticket.number} />
      <TicketTimestamps customerView={false} locale={locale} ticket={ticket} />
    </>
  );
}
