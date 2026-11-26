"use client";

import type { TicketAssignableAgents } from "@repo/contracts";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Assignee property for both audiences. Only Admin + writable + not Closed
 * gets the editable select; everyone else sees the current assignee.
 */
export function TicketPropertyAssignee({
  customerView,
  assigneeId,
  assigneeName,
  selectedAssigneeId,
  hasCurrentAssigneeOption,
  canAssign,
  agents,
  agentsPending,
  agentsError,
  isSaving,
  errorMessage,
  demoActionMessage,
  onChange,
}: {
  customerView: boolean;
  assigneeId: string | null;
  assigneeName: string | null;
  selectedAssigneeId: string | null;
  hasCurrentAssigneeOption: boolean;
  canAssign: boolean;
  agents: TicketAssignableAgents["agents"];
  agentsPending: boolean;
  agentsError: boolean;
  isSaving: boolean;
  errorMessage: string | null;
  demoActionMessage: string | null;
  onChange: (assigneeId: string | null) => void;
}) {
  const t = useTranslations("tickets");

  return (
    <div>
      <dt>{t("assigneeLabel")}</dt>
      <dd>
        {customerView ? (
          assigneeName ? (
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className="ticket-assignee-avatar inline-flex size-[22px] flex-none items-center justify-center rounded-full bg-accent-soft text-[9.5px] font-semibold text-accent-foreground"
              >
                {[...assigneeName][0] ?? "?"}
              </span>
              <span>{assigneeName}</span>
            </span>
          ) : (
            t("unassigned")
          )
        ) : canAssign ? (
          <>
            <Select
              items={[
                { value: "unassigned", label: t("unassigned") },
                ...(hasCurrentAssigneeOption && assigneeId
                  ? [
                      {
                        value: assigneeId,
                        label: `${assigneeName ?? t("unassigned")} — ${t("assignmentUnavailable")}`,
                      },
                    ]
                  : []),
                ...agents.map((agent) => ({
                  value: agent.id,
                  label: agent.name,
                })),
              ]}
              value={selectedAssigneeId ?? "unassigned"}
              onValueChange={(value) => {
                onChange(value === "unassigned" ? null : value);
              }}
              disabled={isSaving || agentsPending || agentsError}
            >
              <SelectTrigger aria-label={t("assigneeLabel")} variant="field">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                <SelectItem value="unassigned">{t("unassigned")}</SelectItem>
                {hasCurrentAssigneeOption && assigneeId ? (
                  <SelectItem disabled value={assigneeId}>
                    {assigneeName ?? t("unassigned")} —{" "}
                    {t("assignmentUnavailable")}
                  </SelectItem>
                ) : null}
                {agents.map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>
                    {agent.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isSaving ? (
              <span
                className="ticket-status-hint mt-[5px] block text-[11.5px] leading-[1.45] text-muted-foreground"
                role="status"
              >
                <LoaderCircle
                  aria-hidden="true"
                  className="request-spinner"
                  size={12}
                />
                {t("assignmentSaving")}
              </span>
            ) : null}
            {agentsError ? (
              <span
                className="ticket-field-error mt-1.5 block text-[12px] leading-[1.45] text-danger"
                role="alert"
              >
                {t("errors.assignmentOptions")}
              </span>
            ) : null}
            {errorMessage ? (
              <span
                className="ticket-field-error mt-1.5 block text-[12px] leading-[1.45] text-danger"
                role="alert"
              >
                {errorMessage}
              </span>
            ) : null}
            {demoActionMessage ? (
              <span
                className="ticket-status-hint mt-1.5 block text-[12px] leading-[1.45] text-muted-foreground"
                role="status"
              >
                {demoActionMessage}
              </span>
            ) : null}
          </>
        ) : (
          <div
            className={`ticket-assignee-current mt-1.5 flex min-w-0 items-center gap-[7px]${assigneeName ? "" : " ticket-assignee-current--unassigned text-muted-foreground"}`}
          >
            {assigneeName ? (
              <span
                aria-hidden="true"
                className="ticket-assignee-avatar inline-flex size-[22px] flex-none items-center justify-center rounded-full bg-accent-soft text-[9.5px] font-semibold text-accent-foreground"
              >
                {[...assigneeName][0] ?? "?"}
              </span>
            ) : null}
            <span>{assigneeName ?? t("unassigned")}</span>
          </div>
        )}
      </dd>
    </div>
  );
}
