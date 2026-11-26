"use client";

import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogError,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ticketButtonInkClass,
  ticketButtonQuietClass,
} from "../ticket-button-classes";

/**
 * Customer closure confirmation. Escape is blocked while the close request is
 * pending, both actions stay disabled until it settles, and a backdrop press
 * never closes the dialog. Base UI restores focus to the invoking control.
 */
export function CloseTicketDialog({
  open,
  isPending,
  errorMessage,
  demoActionMessage,
  onConfirm,
  onDismiss,
}: {
  open: boolean;
  isPending: boolean;
  errorMessage: string | null;
  demoActionMessage: string | null;
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("tickets");

  return (
    <Dialog
      dismissOnEscape={!isPending}
      onOpenChange={(next) => {
        if (!next) onDismiss();
      }}
      open={open}
    >
      <DialogContent>
        <DialogTitle>{t("confirmResolvedTitle")}</DialogTitle>
        <DialogDescription>{t("confirmResolvedDescription")}</DialogDescription>
        {errorMessage ? <DialogError>{errorMessage}</DialogError> : null}
        {demoActionMessage ? (
          <p
            className="m-0 text-[13px] leading-[1.5] text-muted-foreground"
            role="status"
          >
            {demoActionMessage}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            className={ticketButtonQuietClass}
            disabled={isPending}
            onClick={onDismiss}
            type="button"
          >
            {t("cancel")}
          </Button>
          <Button
            className={ticketButtonInkClass}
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
