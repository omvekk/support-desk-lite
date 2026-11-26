"use client";

import type {
  TicketAssignableAgents,
  TicketDetail,
  TicketStatus,
} from "@repo/contracts";
import { useTranslations } from "next-intl";
import type { TicketDemoAction } from "./ticket-detail-action-gate";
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
  statusChoices,
  statusSaving,
  statusError,
  onStatusChange,
  assignableAgents,
  assignableAgentsPending,
  assignableAgentsError,
  fieldActions,
  demoActionTarget,
  demoActionMessage,
}: {
  detail: TicketDetail;
  locale: string;
  access: TicketDetailAccess;
  statusChoices: TicketStatus[];
  statusSaving: boolean;
  statusError: unknown;
  onStatusChange: (next: TicketStatus) => void;
  assignableAgents: TicketAssignableAgents | undefined;
  assignableAgentsPending: boolean;
  assignableAgentsError: boolean;
  fieldActions: FieldActions;
  demoActionTarget: TicketDemoAction | null;
  demoActionMessage: string;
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
      demoActionMessage={
        demoActionTarget === "status" ? demoActionMessage : null
      }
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
      demoActionMessage={
        demoActionTarget === "category" ? demoActionMessage : null
      }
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
      canAssign={access.canAssign}
      customerView={customerView}
      errorMessage={
        fieldActions.assignmentMutation.error
          ? assignmentErrorMessage(t, fieldActions.assignmentMutation.error)
          : null
      }
      hasCurrentAssigneeOption={fieldActions.hasCurrentAssigneeOption}
      isSaving={fieldActions.assignmentMutation.isPending}
      demoActionMessage={
        demoActionTarget === "assignment" ? demoActionMessage : null
      }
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
        demoActionMessage={
          demoActionTarget === "priority" ? demoActionMessage : null
        }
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
