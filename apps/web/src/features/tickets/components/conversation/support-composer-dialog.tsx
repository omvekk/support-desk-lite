"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ticketButtonPrimaryClass,
  ticketButtonQuietClass,
} from "../ticket-button-classes";

/**
 * AI suggestion replacement confirmation. Cancelling (button or Escape) keeps
 * the current draft; confirming replaces only the Public Reply draft. The
 * dialog does not close on backdrop presses and has no pending state.
 */
export function ReplaceSuggestionDialog({
  open,
  onCancel,
  onReplace,
}: {
  open: boolean;
  onCancel: () => void;
  onReplace: () => void;
}) {
  const t = useTranslations("tickets.analysis");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
    >
      <DialogContent>
        <DialogTitle>{t("replaceTitle")}</DialogTitle>
        <DialogDescription>{t("replaceDescription")}</DialogDescription>
        <DialogFooter>
          <Button
            className={ticketButtonQuietClass}
            onClick={onCancel}
            type="button"
          >
            {t("cancel")}
          </Button>
          <Button
            className={ticketButtonPrimaryClass}
            onClick={onReplace}
            type="button"
          >
            {t("replaceDraft")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
