"use client";

import type { TicketStatus } from "@repo/contracts";
import { CircleDot, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { statusClass } from "./ticket-detail-format";

/**
 * Status property. Choosing Waiting Customer or Resolved is only an intent;
 * the workspace routes it to the composer. Only In Progress writes directly.
 */
export function TicketPropertyStatus({
  status,
  customerView,
  canChange,
  choices,
  isSaving,
  errorMessage,
  demoActionMessage,
  onSelect,
}: {
  status: TicketStatus;
  customerView: boolean;
  canChange: boolean;
  choices: TicketStatus[];
  isSaving: boolean;
  errorMessage: string | null;
  demoActionMessage: string | null;
  onSelect: (next: TicketStatus) => void;
}) {
  const t = useTranslations("tickets");

  return (
    <div>
      <dt>{t("statusLabel")}</dt>
      <dd>
        {canChange ? (
          <>
            <Select
              items={choices.map((choice) => ({
                value: choice,
                label: t(`status.${choice}`),
              }))}
              value={status}
              onValueChange={(value) => {
                if (value) onSelect(value as TicketStatus);
              }}
              disabled={isSaving}
            >
              <SelectTrigger
                aria-describedby="ticket-status-hint"
                aria-busy={isSaving}
                aria-label={t("statusLabel")}
                variant="field"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" alignItemWithTrigger={false}>
                {choices.map((choice) => (
                  <SelectItem key={choice} value={choice}>
                    {t(`status.${choice}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span
              className="ticket-status-hint mt-[5px] block text-[11.5px] leading-[1.45] text-muted-foreground"
              id="ticket-status-hint"
              role="status"
            >
              {isSaving ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="request-spinner"
                  size={12}
                />
              ) : null}
              {isSaving ? t("statusSaving") : t("statusReplyChangeHint")}
            </span>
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
        ) : customerView ? (
          <span className={statusClass(status)}>
            <CircleDot aria-hidden="true" size={11} />
            {t(`status.${status}`)}
          </span>
        ) : (
          t(`status.${status}`)
        )}
      </dd>
    </div>
  );
}
