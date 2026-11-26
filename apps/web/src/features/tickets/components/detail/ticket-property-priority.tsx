"use client";

import type {
  TicketAnalysisStatus,
  TicketPriority,
  TicketStatus,
} from "@repo/contracts";
import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ticketPriorities } from "./ticket-detail-constants";
import { TicketFieldState } from "./ticket-field-state";

/**
 * Priority property, mirroring Category: pending drafts survive failed saves
 * and confirmation is a separate explicit step.
 */
export function TicketPropertyPriority({
  value,
  pendingValue,
  confirmed,
  analysisStatus,
  analysisValue,
  ticketStatus,
  editable,
  showFieldState,
  isSaving,
  errorMessage,
  demoActionMessage,
  onDraftChange,
  onConfirm,
}: {
  value: TicketPriority;
  pendingValue: TicketPriority | null;
  confirmed: boolean;
  analysisStatus: TicketAnalysisStatus | null;
  analysisValue: TicketPriority | null;
  ticketStatus: TicketStatus;
  editable: boolean;
  showFieldState: boolean;
  isSaving: boolean;
  errorMessage: string | null;
  demoActionMessage: string | null;
  onDraftChange: (value: TicketPriority) => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("tickets");
  const draftValue = pendingValue ?? value;

  return (
    <div>
      <dt>{t("priorityLabel")}</dt>
      <dd>
        {editable ? (
          <>
            <Select
              items={ticketPriorities.map((priority) => ({
                value: priority,
                label: t(`priority.${priority}`),
              }))}
              value={draftValue}
              onValueChange={(next) => {
                if (next) onDraftChange(next as TicketPriority);
              }}
              disabled={isSaving}
            >
              <SelectTrigger aria-label={t("priorityLabel")} variant="field">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                {ticketPriorities.map((priority) => (
                  <SelectItem key={priority} value={priority}>
                    {t(`priority.${priority}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <TicketFieldState
              analysisStatus={analysisStatus}
              analysisValue={analysisValue}
              canConfirm
              confirmed={confirmed}
              field="priority"
              isSaving={isSaving}
              onConfirm={onConfirm}
              pendingChanged={pendingValue !== null && pendingValue !== value}
              demoActionMessage={demoActionMessage}
              ticketStatus={ticketStatus}
              value={draftValue}
            />
            {errorMessage ? (
              <span
                className="ticket-field-error mt-1.5 block text-[12px] leading-[1.45] text-danger"
                role="alert"
              >
                {errorMessage}
              </span>
            ) : null}
          </>
        ) : (
          <>
            {t(`priority.${value}`)}
            {showFieldState ? (
              <TicketFieldState
                analysisStatus={analysisStatus}
                analysisValue={analysisValue}
                canConfirm={false}
                confirmed={confirmed}
                field="priority"
                isSaving={false}
                onConfirm={() => {}}
                pendingChanged={false}
                demoActionMessage={null}
                ticketStatus={ticketStatus}
                value={value}
              />
            ) : null}
          </>
        )}
      </dd>
    </div>
  );
}
