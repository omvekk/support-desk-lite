"use client";

import { Menu } from "@base-ui/react/menu";
import {
  CheckCircle2,
  ChevronDown,
  Clock3,
  LockKeyhole,
  MessageSquare,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { TabsList, TabsTab } from "@/components/ui/tabs";
import { ticketButtonPrimaryFootClass } from "../ticket-button-classes";

export type MessageMode = "reply" | "note";
export type ReplyIntent = "waiting_customer" | "resolved";

/**
 * Public Reply / Internal Note tab list. Rendered inside the composer's shared
 * `Tabs` root; the two panels stay mounted there so unsent drafts survive tab
 * switches, locale changes, polling and query refreshes. The `ticket-reply-tab`
 * hook and explicit ids remain because the panel wiring and existing journeys
 * reference them.
 */
export function SupportComposerTabs() {
  const t = useTranslations("tickets");

  return (
    <TabsList
      aria-label={t("messageComposerLabel")}
      className="ticket-reply-tabs flex flex-wrap gap-1.5"
    >
      <TabsTab
        className="ticket-reply-tab h-8"
        id="ticket-reply-tab"
        value="reply"
      >
        <MessageSquare aria-hidden="true" size={13} />
        {t("replyLabel")}
      </TabsTab>
      <TabsTab
        className="ticket-reply-tab h-8"
        id="ticket-note-tab"
        value="note"
      >
        <LockKeyhole aria-hidden="true" size={13} />
        {t("internalNote")}
      </TabsTab>
    </TabsList>
  );
}

const sendMenuClass =
  "ticket-send-menu z-50 grid min-w-[210px] rounded-[9px] border border-input bg-card p-1 shadow-2";

const sendMenuItemClass =
  "ticket-send-menu__item flex min-h-9 w-full cursor-default items-center justify-start gap-2 rounded-md px-[9px] py-2 text-left text-[13px] text-secondary-foreground outline-none hover:bg-secondary hover:text-secondary-foreground focus-visible:bg-secondary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[0.56]";

/** Send split-button menu for Public Reply status intents. */
export function SendIntentMenu({
  open,
  disabled,
  onOpenChange,
  onSend,
}: {
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onSend: (intent: ReplyIntent) => void;
}) {
  const t = useTranslations("tickets");

  return (
    <Menu.Root modal={false} open={open} onOpenChange={onOpenChange}>
      <Menu.Trigger
        aria-label={t("replyStatusActions")}
        className={`${ticketButtonPrimaryFootClass} ticket-send-menu-toggle min-w-8 rounded-l-none border-l border-l-[rgb(255_255_255/28%)] px-[7px] active:translate-y-0!`}
        disabled={disabled}
        render={<Button type="button" />}
      >
        <ChevronDown aria-hidden="true" size={14} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" side="top" sideOffset={6}>
          <Menu.Popup
            aria-label={t("replyStatusActions")}
            className={sendMenuClass}
          >
            <div className="ticket-send-menu__note px-[9px] pt-[7px] pb-1 text-[11.5px] leading-[1.4] text-muted-foreground">
              {t("replyStatusActions")}
            </div>
            <Menu.Item
              className={sendMenuItemClass}
              closeOnClick={false}
              disabled={disabled}
              onClick={() => onSend("waiting_customer")}
            >
              <Clock3 aria-hidden="true" size={14} />
              {t("sendAndMarkWaiting")}
            </Menu.Item>
            <Menu.Item
              className={sendMenuItemClass}
              closeOnClick={false}
              disabled={disabled}
              onClick={() => onSend("resolved")}
            >
              <CheckCircle2 aria-hidden="true" size={14} />
              {t("sendAndMarkResolved")}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** Closed-ticket replacement for the whole composer. */
export function ComposerReadOnly() {
  const t = useTranslations("tickets");

  return (
    <div
      className="ticket-readonly-composer flex items-start gap-[9px] border-t border-warning-line bg-warning-soft px-5 py-[14px] text-[12.5px] leading-[1.55] text-warning [&>svg]:mt-px [&>svg]:flex-none [&_p]:m-0 [&_strong]:font-[650]"
      role="status"
    >
      <LockKeyhole aria-hidden="true" size={16} />
      <p>
        <strong>{t("closedReplyTitle")}</strong>{" "}
        {t("closedStaffComposerDescription")}
      </p>
    </div>
  );
}
