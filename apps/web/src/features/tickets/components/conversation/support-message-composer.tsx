"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  type CreateInternalNoteRequest,
  type CreatePublicReplyRequest,
  createInternalNoteRequestSchema,
  createPublicReplyRequestSchema,
  type PublicReplyOperationRequest,
} from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { LoaderCircle, LockKeyhole, Send, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Tabs, TabsPanel } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { clientEnv } from "@/config/env.client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { invalidateTicketData } from "../../query-keys";
import { sendInternalNote, sendPublicReply } from "../../requests";
import { ticketButtonPrimaryFootClass } from "../ticket-button-classes";
import {
  composerSectionClass,
  replyFootClass as footClass,
  composerAlertClass as formAlertClass,
  replyBoxClass,
  replyCountClass,
  replyHintClass,
  composerSuccessClass as replySuccessClass,
  replyTextareaClass as textareaClass,
} from "./composer-classes";
import { ReplaceSuggestionDialog } from "./support-composer-dialog";
import { noteErrorMessage, replyErrorMessage } from "./support-composer-errors";
import {
  ComposerReadOnly,
  type MessageMode,
  type ReplyIntent,
  SendIntentMenu,
  SupportComposerTabs,
} from "./support-composer-parts";

const panelClass = "ticket-reply-panel grid gap-2";

/**
 * Internal-note variant of the reply box. Inlined here because this composer is
 * its only consumer; `cn` is still required so `border-warning-line` wins over
 * the shared `border-input` instead of depending on stylesheet order.
 */
const noteBoxClass = cn(
  replyBoxClass,
  "ticket-reply-box--note border-warning-line bg-surface-note",
);

/** Status hint under the note composer; single consumer, so kept local. */
const replyStatusHintClass =
  "ticket-reply-status-hint mt-[5px] block text-[11.5px] leading-[1.45] text-muted-foreground";

/**
 * Narrow Base UI's `any` tab value to the composer's two modes. The composer
 * only ever renders the `reply` and `note` tabs, so this mirrors the runtime
 * guard the knowledge editor uses for its own tabs.
 */
function isMessageMode(value: unknown): value is MessageMode {
  return value === "reply" || value === "note";
}

const sendActionsClass =
  "ticket-send-actions relative inline-flex flex-none items-stretch [&>.ticket-button:first-child]:rounded-r-none";

/**
 * Support Desk conversation composer. Public Reply and Internal Note keep
 * independent page-local forms; both panels stay mounted across tab switches,
 * polling, refresh and locale changes because React keeps this component
 * identity stable and the Tabs panels use `keepMounted`.
 */
export function SupportMessageComposer({
  ticketId,
  status,
  replyRequiredStatus,
  onClearStatusRequest,
  replySuggestionRequest,
  onReplySuggestionHandled,
}: {
  ticketId: string;
  status: string;
  replyRequiredStatus?: "waiting_customer" | "resolved" | null;
  onClearStatusRequest?: () => void;
  replySuggestionRequest?: { id: number; text: string } | null;
  onReplySuggestionHandled?: () => void;
}) {
  const t = useTranslations("tickets");
  const tAnalysis = useTranslations("tickets.analysis");
  const queryClient = useQueryClient();
  const currentUser = useQuery(currentUserQueryOptions());
  const userId = currentUser.data?.id;
  const isClosed = status === "closed";
  const writesAllowed = currentUser.data?.businessWritesAllowed ?? false;
  const [mode, setMode] = useState<MessageMode>("reply");
  const [replyError, setReplyError] = useState<string | undefined>();
  const [noteError, setNoteError] = useState<string | undefined>();
  const [replyDemoBlocked, setReplyDemoBlocked] = useState(false);
  const [noteDemoBlocked, setNoteDemoBlocked] = useState(false);
  const [replySent, setReplySent] = useState(false);
  const [noteSent, setNoteSent] = useState(false);
  const [sendMenuOpen, setSendMenuOpen] = useState(false);
  const [pendingSuggestedReply, setPendingSuggestedReply] = useState<
    string | null
  >(null);
  const [replySuggestionApplied, setReplySuggestionApplied] = useState(false);
  const [focusReplyAfterSuggestion, setFocusReplyAfterSuggestion] =
    useState(false);
  const handledSuggestionId = useRef<number | null>(null);
  const replyForm = useForm<CreatePublicReplyRequest>({
    defaultValues: { body: "" },
    resolver: zodResolver(createPublicReplyRequestSchema),
    mode: "onSubmit",
  });
  const noteForm = useForm<CreateInternalNoteRequest>({
    defaultValues: { body: "" },
    resolver: zodResolver(createInternalNoteRequestSchema),
    mode: "onSubmit",
  });
  const replyBody = replyForm.watch("body");
  const noteBody = noteForm.watch("body");

  useEffect(() => {
    const request = replySuggestionRequest;
    if (!request || handledSuggestionId.current === request.id) return;
    handledSuggestionId.current = request.id;
    onReplySuggestionHandled?.();

    if (isClosed) return;

    setMode("reply");
    setFocusReplyAfterSuggestion(true);
    setReplyError(undefined);
    setReplySent(false);
    const currentDraft = replyForm.getValues("body");
    if (currentDraft.length > 0) {
      setPendingSuggestedReply(request.text);
      return;
    }

    replyForm.setValue("body", request.text, { shouldDirty: true });
    replyForm.clearErrors("body");
    setReplySuggestionApplied(true);
  }, [isClosed, onReplySuggestionHandled, replyForm, replySuggestionRequest]);

  useEffect(() => {
    if (!focusReplyAfterSuggestion || mode !== "reply") return;
    // While the replacement confirmation is open, focus belongs to the
    // dialog; the flag survives so confirming still focuses the draft.
    if (pendingSuggestedReply !== null) return;
    replyForm.setFocus("body");
    setFocusReplyAfterSuggestion(false);
  }, [focusReplyAfterSuggestion, mode, pendingSuggestedReply, replyForm]);

  useEffect(() => {
    if (!replyRequiredStatus) return;
    setMode("reply");
  }, [replyRequiredStatus]);

  useEffect(() => {
    if (replyRequiredStatus && mode === "reply") {
      replyForm.setFocus("body");
    }
  }, [mode, replyForm, replyRequiredStatus]);

  useEffect(() => {
    if (!sendMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSendMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [sendMenuOpen]);

  const invalidateTicket = () =>
    invalidateTicketData(queryClient, userId ?? "", ticketId);

  const replyMutation = useMutation({
    mutationFn: (values: PublicReplyOperationRequest) =>
      sendPublicReply(clientEnv.NEXT_PUBLIC_API_URL, ticketId, values),
    onSuccess: async () => {
      setReplyError(undefined);
      setReplySent(true);
      setReplySuggestionApplied(false);
      replyForm.reset({ body: "" });
      setSendMenuOpen(false);
      onClearStatusRequest?.();
      await invalidateTicket();
    },
    onError: (error: unknown) => {
      setReplySent(false);
      setReplyError(replyErrorMessage(t, error));
    },
  });
  const noteMutation = useMutation({
    mutationFn: (values: CreateInternalNoteRequest) =>
      sendInternalNote(clientEnv.NEXT_PUBLIC_API_URL, ticketId, values),
    onSuccess: async () => {
      setNoteError(undefined);
      setNoteSent(true);
      noteForm.reset({ body: "" });
      await invalidateTicket();
    },
    onError: (error: unknown) => {
      setNoteSent(false);
      setNoteError(noteErrorMessage(t, error));
    },
  });

  const disabled = isClosed || currentUser.isPending || replyMutation.isPending;
  const noteDisabled =
    isClosed || currentUser.isPending || noteMutation.isPending;

  if (isClosed) {
    return <ComposerReadOnly />;
  }

  function submitReply(values: CreatePublicReplyRequest, intent?: ReplyIntent) {
    setReplyDemoBlocked(false);
    setReplyError(undefined);
    setReplySent(false);
    replyMutation.mutate({
      body: values.body.trim(),
      ...(intent ? { intent } : {}),
    });
  }

  function submitNote(values: CreateInternalNoteRequest) {
    setNoteDemoBlocked(false);
    setNoteError(undefined);
    setNoteSent(false);
    noteMutation.mutate({ body: values.body.trim() });
  }

  function handleReplyFormSubmit(event: FormEvent<HTMLFormElement>) {
    if (!writesAllowed) {
      event.preventDefault();
      setReplyDemoBlocked(true);
      return;
    }
    void replyForm.handleSubmit((values) => submitReply(values))(event);
  }

  function handleNoteFormSubmit(event: FormEvent<HTMLFormElement>) {
    if (!writesAllowed) {
      event.preventDefault();
      setNoteDemoBlocked(true);
      return;
    }
    void noteForm.handleSubmit(submitNote)(event);
  }

  function sendWithIntent(intent: ReplyIntent) {
    if (!writesAllowed) {
      setReplyDemoBlocked(true);
      return;
    }
    setReplyDemoBlocked(false);
    void replyForm.handleSubmit((values) => submitReply(values, intent))();
  }

  return (
    <section
      aria-label={t("messageComposerLabel")}
      className={composerSectionClass}
    >
      <Tabs
        className="grid gap-2"
        onValueChange={(value) => {
          if (isMessageMode(value)) setMode(value);
        }}
        value={mode}
      >
        <SupportComposerTabs />
        <TabsPanel
          className={panelClass}
          keepMounted
          render={<form onSubmit={handleReplyFormSubmit} />}
          value="reply"
        >
          {replySuggestionApplied ? (
            <p className={replySuccessClass} role="status">
              {tAnalysis("inserted")}
            </p>
          ) : null}
          <div className={replyBoxClass}>
            <label className="sr-only" htmlFor="ticket-public-reply">
              {t("replyLabel")}
            </label>
            <Textarea
              aria-describedby="ticket-public-reply-hint ticket-public-reply-validation ticket-public-reply-error"
              aria-invalid={Boolean(
                replyForm.formState.errors.body || replyError,
              )}
              className={textareaClass}
              disabled={disabled}
              id="ticket-public-reply"
              maxLength={4000}
              placeholder={t("replyPlaceholder")}
              rows={4}
              {...replyForm.register("body", {
                onChange: () => setReplySuggestionApplied(false),
              })}
            />
            {replyRequiredStatus ? (
              <p className={replyStatusHintClass} role="status">
                {t("statusReplyRequired", {
                  status: t(`status.${replyRequiredStatus}`),
                })}
              </p>
            ) : null}
            <div className={footClass(false)}>
              <span className={replyHintClass} id="ticket-public-reply-hint">
                <ShieldCheck aria-hidden="true" size={13} />
                {t("replyHint")}
              </span>
              <span aria-live="polite" className={replyCountClass}>
                {replyBody.length} / 4000
              </span>
              <div className={sendActionsClass}>
                <Button
                  className={ticketButtonPrimaryFootClass}
                  disabled={disabled}
                  aria-busy={replyMutation.isPending}
                  aria-live="polite"
                  type="submit"
                >
                  {replyMutation.isPending ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="request-spinner"
                      size={14}
                    />
                  ) : (
                    <Send aria-hidden="true" size={14} />
                  )}
                  {replyMutation.isPending ? t("sendingReply") : t("sendReply")}
                </Button>
                <SendIntentMenu
                  disabled={disabled}
                  onSend={sendWithIntent}
                  onToggle={() => setSendMenuOpen((open) => !open)}
                  open={sendMenuOpen}
                />
              </div>
            </div>
          </div>
          {replyForm.formState.errors.body ? (
            <p
              className={formAlertClass}
              id="ticket-public-reply-validation"
              role="alert"
            >
              {t("replyInvalid")}
            </p>
          ) : null}
          {replyDemoBlocked ? (
            <p className={formAlertClass} role="status">
              {t("demoActionUnavailable")}
            </p>
          ) : null}
          {replyError ? (
            <p
              className={formAlertClass}
              id="ticket-public-reply-error"
              role="alert"
            >
              {replyError}
            </p>
          ) : null}
          {replySent ? (
            <p className={replySuccessClass} role="status">
              {t("replySent")}
            </p>
          ) : null}
        </TabsPanel>
        <TabsPanel
          className={panelClass}
          keepMounted
          render={<form onSubmit={handleNoteFormSubmit} />}
          value="note"
        >
          <div className={noteBoxClass}>
            <label className="sr-only" htmlFor="ticket-internal-note">
              {t("internalNote")}
            </label>
            <Textarea
              aria-describedby="ticket-internal-note-hint ticket-internal-note-validation ticket-internal-note-error"
              aria-invalid={Boolean(
                noteForm.formState.errors.body || noteError,
              )}
              className={textareaClass}
              disabled={noteDisabled}
              id="ticket-internal-note"
              maxLength={4000}
              placeholder={t("internalNotePlaceholder")}
              rows={4}
              {...noteForm.register("body")}
            />
            <div className={footClass(true)}>
              <span className={replyHintClass} id="ticket-internal-note-hint">
                <LockKeyhole aria-hidden="true" size={13} />
                {t("internalNoteHint")}
              </span>
              <span aria-live="polite" className={replyCountClass}>
                {noteBody.length} / 4000
              </span>
              <Button
                className={ticketButtonPrimaryFootClass}
                disabled={noteDisabled}
                aria-busy={noteMutation.isPending}
                aria-live="polite"
                type="submit"
              >
                {noteMutation.isPending ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="request-spinner"
                    size={14}
                  />
                ) : (
                  <Send aria-hidden="true" size={14} />
                )}
                {noteMutation.isPending
                  ? t("sendingInternalNote")
                  : t("sendInternalNote")}
              </Button>
            </div>
          </div>
          {noteForm.formState.errors.body ? (
            <p
              className={formAlertClass}
              id="ticket-internal-note-validation"
              role="alert"
            >
              {t("internalNoteInvalid")}
            </p>
          ) : null}
          {noteDemoBlocked ? (
            <p className={formAlertClass} role="status">
              {t("demoActionUnavailable")}
            </p>
          ) : null}
          {noteError ? (
            <p
              className={formAlertClass}
              id="ticket-internal-note-error"
              role="alert"
            >
              {noteError}
            </p>
          ) : null}
          {noteSent ? (
            <p className={replySuccessClass} role="status">
              {t("internalNoteSent")}
            </p>
          ) : null}
        </TabsPanel>
      </Tabs>
      <ReplaceSuggestionDialog
        open={pendingSuggestedReply !== null}
        onCancel={() => {
          setPendingSuggestedReply(null);
          setFocusReplyAfterSuggestion(false);
        }}
        onReplace={() => {
          if (pendingSuggestedReply === null) return;
          replyForm.setValue("body", pendingSuggestedReply, {
            shouldDirty: true,
          });
          replyForm.clearErrors("body");
          setReplySuggestionApplied(true);
          setPendingSuggestedReply(null);
          setFocusReplyAfterSuggestion(true);
        }}
      />
    </section>
  );
}
