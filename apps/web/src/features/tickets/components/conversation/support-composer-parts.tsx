"use client";

import {
  CheckCircle2,
  ChevronDown,
  Clock3,
  LockKeyhole,
  MessageSquare,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export type MessageMode = "reply" | "note";
export type ReplyIntent = "waiting_customer" | "resolved";

/** Public Reply / Internal Note tab list. Purely presentational. */
export function SupportComposerTabs({
  mode,
  onChange,
}: {
  mode: MessageMode;
  onChange: (mode: MessageMode) => void;
}) {
  const t = useTranslations("tickets");

  return (
    <div
      aria-label={t("messageComposerLabel")}
      className="ticket-reply-tabs"
      role="tablist"
    >
      <Button
        aria-selected={mode === "reply"}
        className="ticket-reply-tab"
        id="ticket-reply-tab"
        onClick={() => onChange("reply")}
        role="tab"
        type="button"
      >
        <MessageSquare aria-hidden="true" size={13} />
        {t("replyLabel")}
      </Button>
      <Button
        aria-selected={mode === "note"}
        className="ticket-reply-tab"
        id="ticket-note-tab"
        onClick={() => onChange("note")}
        role="tab"
        type="button"
      >
        <LockKeyhole aria-hidden="true" size={13} />
        {t("internalNote")}
      </Button>
    </div>
  );
}

/** Send split-button menu for Public Reply status intents. */
export function SendIntentMenu({
  open,
  disabled,
  onToggle,
  onSend,
}: {
  open: boolean;
  disabled: boolean;
  onToggle: () => void;
  onSend: (intent: ReplyIntent) => void;
}) {
  const t = useTranslations("tickets");

  return (
    <>
      <Button
        aria-expanded={open}
        aria-label={t("replyStatusActions")}
        className="ticket-button ticket-button--primary ticket-send-menu-toggle"
        disabled={disabled}
        onClick={onToggle}
        type="button"
      >
        <ChevronDown aria-hidden="true" size={14} />
      </Button>
      {open ? (
        <fieldset className="ticket-send-menu">
          <legend className="ticket-sr-only">{t("replyStatusActions")}</legend>
          <div className="ticket-send-menu__note">
            {t("replyStatusActions")}
          </div>
          <Button
            className="ticket-send-menu__item"
            disabled={disabled}
            onClick={() => onSend("waiting_customer")}
            type="button"
          >
            <Clock3 aria-hidden="true" size={14} />
            {t("sendAndMarkWaiting")}
          </Button>
          <Button
            className="ticket-send-menu__item"
            disabled={disabled}
            onClick={() => onSend("resolved")}
            type="button"
          >
            <CheckCircle2 aria-hidden="true" size={14} />
            {t("sendAndMarkResolved")}
          </Button>
        </fieldset>
      ) : null}
    </>
  );
}

/** Read-only / Closed replacement for the whole composer. */
export function ComposerReadOnly({ closed }: { closed: boolean }) {
  const t = useTranslations("tickets");

  return (
    <div className="ticket-readonly-composer" role="status">
      <LockKeyhole aria-hidden="true" size={16} />
      <p>
        <strong>{closed ? t("closedReplyTitle") : t("readOnlyTitle")}</strong>{" "}
        {closed
          ? t("closedStaffComposerDescription")
          : t("internalNoteReadOnlyDescription")}
      </p>
    </div>
  );
}
