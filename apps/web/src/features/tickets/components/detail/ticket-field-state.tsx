"use client";

import type { TicketStatus } from "@repo/contracts";
import {
  AlertCircle,
  CheckCircle2,
  CircleDot,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export type TicketFieldName = "category" | "priority";

/**
 * Field confirmation state shared by Category and Priority. The confirmation
 * affordance is explicit: callers pass whether the current viewer may save.
 */
export function TicketFieldState({
  field,
  value,
  confirmed,
  pendingChanged,
  isSaving,
  canConfirm,
  analysisStatus,
  analysisValue,
  ticketStatus,
  onConfirm,
}: {
  field: TicketFieldName;
  value: string;
  confirmed: boolean;
  pendingChanged: boolean;
  isSaving: boolean;
  canConfirm: boolean;
  analysisStatus: "pending" | "processing" | "completed" | "failed" | null;
  analysisValue: string | null;
  ticketStatus: TicketStatus;
  onConfirm: () => void;
}) {
  const t = useTranslations("tickets");

  let kind: "closed" | "confirmed" | "synced" | "manual" | "pending";
  let main: string;
  let note: string;
  let actionLabel: string | null = null;

  if (ticketStatus === "closed") {
    kind = "closed";
    main = t("fields.closed");
    note = confirmed
      ? t("fields.confirmedReadOnlyField")
      : t("fields.readOnlyField");
  } else if (confirmed && !pendingChanged) {
    kind = "confirmed";
    main = t("fields.confirmed");
    note = t("fields.confirmedNote");
  } else if (analysisValue !== null && analysisValue === value) {
    kind = "synced";
    main = t("fields.aiWrote");
    note = canConfirm
      ? t("fields.awaitingConfirmation")
      : t("fields.awaitingConfirmationReadOnly");
    actionLabel = t("fields.confirm");
  } else if (analysisValue !== null) {
    kind = "manual";
    main = t("fields.differsFromAi");
    note = canConfirm
      ? t("fields.unconfirmed")
      : t("fields.unconfirmedReadOnly");
    actionLabel = t("fields.confirmCurrent");
  } else {
    kind = "pending";
    main = t("fields.unconfirmed");
    note =
      analysisStatus === "failed"
        ? t("fields.analysisFailed")
        : t("fields.awaitingAnalysis");
    actionLabel = t("fields.confirm");
  }

  const Icon = {
    closed: LockKeyhole,
    confirmed: CheckCircle2,
    synced: Sparkles,
    manual: AlertCircle,
    pending: CircleDot,
  }[kind];
  const actionAriaLabel =
    actionLabel === t("fields.confirmCurrent")
      ? field === "category"
        ? t("fields.confirmCurrentCategory")
        : t("fields.confirmCurrentPriority")
      : field === "category"
        ? t("fields.confirmCategory")
        : t("fields.confirmPriority");

  return (
    <div aria-live="polite" className={`ticket-field-state is-${kind}`}>
      <span className="ticket-field-state__main">
        <Icon aria-hidden="true" size={12} />
        <span>{main}</span>
      </span>
      <span className="ticket-field-state__note">{note}</span>
      {actionLabel && canConfirm ? (
        <Button
          aria-busy={isSaving}
          aria-label={actionAriaLabel}
          className="ticket-field-confirm"
          disabled={isSaving}
          onClick={onConfirm}
          type="button"
        >
          {isSaving ? (
            <LoaderCircle
              aria-hidden="true"
              className="request-spinner"
              size={12}
            />
          ) : null}
          {isSaving ? t("fields.saving") : actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
