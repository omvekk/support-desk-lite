"use client";

import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";

/**
 * Customer closure confirmation. Escape is blocked while the close request is
 * pending, and both actions stay disabled until it settles.
 */
export function CloseTicketDialog({
  dialogRef,
  isPending,
  errorMessage,
  onConfirm,
  onDismiss,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  isPending: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("tickets");

  return (
    <dialog
      aria-labelledby="ticket-close-dialog-title"
      className="ticket-confirm-dialog"
      onCancel={(event) => {
        if (isPending) event.preventDefault();
      }}
      ref={dialogRef}
    >
      <h2 id="ticket-close-dialog-title">{t("confirmResolvedTitle")}</h2>
      <p>{t("confirmResolvedDescription")}</p>
      {errorMessage ? (
        <p className="ticket-field-error" role="alert">
          {errorMessage}
        </p>
      ) : null}
      <div className="ticket-confirm-dialog__actions">
        <Button
          className="ticket-button ticket-button--quiet"
          disabled={isPending}
          onClick={onDismiss}
          type="button"
        >
          {t("cancel")}
        </Button>
        <Button
          className="ticket-button ticket-button--ink"
          aria-busy={isPending}
          aria-live="polite"
          disabled={isPending}
          onClick={onConfirm}
          type="button"
        >
          {isPending ? (
            <LoaderCircle
              aria-hidden="true"
              className="request-spinner"
              size={14}
            />
          ) : null}
          {isPending ? t("closingTicket") : t("confirmResolved")}
        </Button>
      </div>
    </dialog>
  );
}
