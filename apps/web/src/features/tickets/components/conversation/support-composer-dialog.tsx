"use client";

import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";

/**
 * AI suggestion replacement confirmation. Cancelling keeps the current draft;
 * confirming replaces only the Public Reply draft.
 */
export function ReplaceSuggestionDialog({
  dialogRef,
  onCancel,
  onReplace,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  onCancel: () => void;
  onReplace: () => void;
}) {
  const t = useTranslations("tickets.analysis");

  return (
    <dialog
      aria-describedby="ticket-reply-suggestion-dialog-description"
      aria-labelledby="ticket-reply-suggestion-dialog-title"
      className="ticket-confirm-dialog"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      ref={dialogRef}
    >
      <h2 id="ticket-reply-suggestion-dialog-title">{t("replaceTitle")}</h2>
      <p id="ticket-reply-suggestion-dialog-description">
        {t("replaceDescription")}
      </p>
      <div className="ticket-confirm-dialog__actions">
        <Button
          className="ticket-button ticket-button--quiet"
          onClick={onCancel}
          type="button"
        >
          {t("cancel")}
        </Button>
        <Button
          className="ticket-button ticket-button--primary"
          onClick={onReplace}
          type="button"
        >
          {t("replaceDraft")}
        </Button>
      </div>
    </dialog>
  );
}
