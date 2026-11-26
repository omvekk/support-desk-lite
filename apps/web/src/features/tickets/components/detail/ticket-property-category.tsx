"use client";

import type {
  TicketAnalysisStatus,
  TicketCategory,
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
import { ticketCategories } from "./ticket-detail-constants";
import { TicketFieldState } from "./ticket-field-state";

/**
 * Category property: editing and confirmation are separate steps. The draft
 * select value survives a failed save; only a success clears it.
 */
export function TicketPropertyCategory({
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
  value: TicketCategory;
  pendingValue: TicketCategory | null;
  confirmed: boolean;
  analysisStatus: TicketAnalysisStatus | null;
  analysisValue: TicketCategory | null;
  ticketStatus: TicketStatus;
  editable: boolean;
  showFieldState: boolean;
  isSaving: boolean;
  errorMessage: string | null;
  demoActionMessage: string | null;
  onDraftChange: (value: TicketCategory) => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("tickets");
  const draftValue = pendingValue ?? value;

  return (
    <div>
      <dt>{t("categoryLabel")}</dt>
      <dd>
        {editable ? (
          <>
            <Select
              items={ticketCategories.map((category) => ({
                value: category,
                label: t(`category.${category}`),
              }))}
              value={draftValue}
              onValueChange={(next) => {
                if (next) onDraftChange(next as TicketCategory);
              }}
              disabled={isSaving}
            >
              <SelectTrigger aria-label={t("categoryLabel")} variant="field">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                {ticketCategories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {t(`category.${category}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <TicketFieldState
              analysisStatus={analysisStatus}
              analysisValue={analysisValue}
              canConfirm
              confirmed={confirmed}
              field="category"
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
            {t(`category.${value}`)}
            {showFieldState ? (
              <TicketFieldState
                analysisStatus={analysisStatus}
                analysisValue={analysisValue}
                canConfirm={false}
                confirmed={confirmed}
                field="category"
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
