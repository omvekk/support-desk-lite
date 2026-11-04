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
import {
  CheckCircle2,
  ChevronDown,
  Clock3,
  LoaderCircle,
  LockKeyhole,
  MessageSquare,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { clientEnv } from "@/config/env.client";
import {
  ApiHttpError,
  ApiNetworkError,
  sendInternalNote,
  sendPublicReply,
} from "@/lib/api-client";
import { currentUserQueryOptions } from "@/lib/current-user-query";
import {
  ticketDetailQueryKey,
  ticketListQueryKey,
  ticketMessagesQueryKey,
} from "@/lib/ticket-query";

type MessageMode = "reply" | "note";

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
  const replaceSuggestionDialogRef = useRef<HTMLDialogElement>(null);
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

    if (isClosed || !writesAllowed) return;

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
  }, [
    isClosed,
    onReplySuggestionHandled,
    replyForm,
    replySuggestionRequest,
    writesAllowed,
  ]);

  useEffect(() => {
    if (!focusReplyAfterSuggestion || mode !== "reply") return;
    replyForm.setFocus("body");
    setFocusReplyAfterSuggestion(false);
  }, [focusReplyAfterSuggestion, mode, replyForm]);

  useEffect(() => {
    const dialog = replaceSuggestionDialogRef.current;
    if (pendingSuggestedReply && dialog && !dialog.open) {
      dialog.showModal();
    } else if (!pendingSuggestedReply && dialog?.open) {
      dialog.close();
    }
  }, [pendingSuggestedReply]);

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

  const invalidateTicket = async () => {
    const invalidations = [
      queryClient.invalidateQueries({
        queryKey: ticketMessagesQueryKey(userId ?? "", ticketId),
      }),
      queryClient.invalidateQueries({
        queryKey: ticketDetailQueryKey(userId ?? "", ticketId),
      }),
    ];
    if (userId) {
      invalidations.push(
        queryClient.invalidateQueries({
          queryKey: ticketListQueryKey(userId, 1, null).slice(0, 3),
        }),
      );
    }
    await Promise.all(invalidations);
  };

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
      if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
        setReplyError(t("errors.replyReadOnly"));
      } else if (error instanceof ApiHttpError && error.status === 401) {
        setReplyError(t("errors.sessionExpired"));
      } else if (error instanceof ApiHttpError && error.status === 403) {
        setReplyError(t("errors.replyForbidden"));
      } else if (error instanceof ApiHttpError && error.status === 409) {
        setReplyError(t("errors.replyConflict"));
      } else if (error instanceof ApiNetworkError) {
        setReplyError(t("errors.network"));
      } else {
        setReplyError(t("errors.reply"));
      }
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
      if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
        setNoteError(t("errors.internalNoteReadOnly"));
      } else if (error instanceof ApiHttpError && error.status === 401) {
        setNoteError(t("errors.sessionExpired"));
      } else if (error instanceof ApiHttpError && error.status === 403) {
        setNoteError(t("errors.internalNoteForbidden"));
      } else if (error instanceof ApiHttpError && error.status === 409) {
        setNoteError(t("errors.internalNoteConflict"));
      } else if (error instanceof ApiNetworkError) {
        setNoteError(t("errors.network"));
      } else {
        setNoteError(t("errors.internalNote"));
      }
    },
  });

  const disabled =
    isClosed ||
    !writesAllowed ||
    currentUser.isPending ||
    replyMutation.isPending;
  const noteDisabled =
    isClosed ||
    !writesAllowed ||
    currentUser.isPending ||
    noteMutation.isPending;

  if (isClosed || (!writesAllowed && !currentUser.isPending)) {
    return (
      <div className="ticket-readonly-composer" role="status">
        <LockKeyhole aria-hidden="true" size={16} />
        <p>
          <strong>
            {isClosed ? t("closedReplyTitle") : t("readOnlyTitle")}
          </strong>{" "}
          {isClosed
            ? t("closedStaffComposerDescription")
            : t("internalNoteReadOnlyDescription")}
        </p>
      </div>
    );
  }

  function submitReply(
    values: CreatePublicReplyRequest,
    intent?: "waiting_customer" | "resolved",
  ) {
    setReplyError(undefined);
    setReplySent(false);
    replyMutation.mutate({
      body: values.body.trim(),
      ...(intent ? { intent } : {}),
    });
  }

  function submitNote(values: CreateInternalNoteRequest) {
    setNoteError(undefined);
    setNoteSent(false);
    noteMutation.mutate({ body: values.body.trim() });
  }

  return (
    <section
      aria-label={t("messageComposerLabel")}
      className="ticket-reply-composer"
    >
      <div
        aria-label={t("messageComposerLabel")}
        className="ticket-reply-tabs"
        role="tablist"
      >
        <Button
          aria-selected={mode === "reply"}
          className="ticket-reply-tab"
          id="ticket-reply-tab"
          onClick={() => setMode("reply")}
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
          onClick={() => setMode("note")}
          role="tab"
          type="button"
        >
          <LockKeyhole aria-hidden="true" size={13} />
          {t("internalNote")}
        </Button>
      </div>
      {mode === "reply" ? (
        <form
          aria-labelledby="ticket-reply-tab"
          className="ticket-reply-panel"
          key="public-reply-panel"
          onSubmit={replyForm.handleSubmit((values) => submitReply(values))}
          role="tabpanel"
        >
          {replySuggestionApplied ? (
            <p className="ticket-reply-success" role="status">
              {tAnalysis("inserted")}
            </p>
          ) : null}
          <div className="ticket-reply-box">
            <label className="ticket-sr-only" htmlFor="ticket-public-reply">
              {t("replyLabel")}
            </label>
            <Textarea
              aria-describedby="ticket-public-reply-hint ticket-public-reply-validation ticket-public-reply-error"
              aria-invalid={Boolean(
                replyForm.formState.errors.body || replyError,
              )}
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
              <p className="ticket-reply-status-hint" role="status">
                {t("statusReplyRequired", {
                  status: t(`status.${replyRequiredStatus}`),
                })}
              </p>
            ) : null}
            <div className="ticket-reply-foot">
              <span className="ticket-reply-hint" id="ticket-public-reply-hint">
                <ShieldCheck aria-hidden="true" size={13} />
                {t("replyHint")}
              </span>
              <span aria-live="polite" className="ticket-reply-count">
                {replyBody.length} / 4000
              </span>
              <div className="ticket-send-actions">
                <Button
                  className="ticket-button ticket-button--primary"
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
                <Button
                  aria-expanded={sendMenuOpen}
                  aria-label={t("replyStatusActions")}
                  className="ticket-button ticket-button--primary ticket-send-menu-toggle"
                  disabled={disabled}
                  onClick={() => setSendMenuOpen((open) => !open)}
                  type="button"
                >
                  <ChevronDown aria-hidden="true" size={14} />
                </Button>
                {sendMenuOpen ? (
                  <fieldset className="ticket-send-menu">
                    <legend className="ticket-sr-only">
                      {t("replyStatusActions")}
                    </legend>
                    <div className="ticket-send-menu__note">
                      {t("replyStatusActions")}
                    </div>
                    <Button
                      className="ticket-send-menu__item"
                      disabled={disabled}
                      onClick={() =>
                        void replyForm.handleSubmit((values) =>
                          submitReply(values, "waiting_customer"),
                        )()
                      }
                      type="button"
                    >
                      <Clock3 aria-hidden="true" size={14} />
                      {t("sendAndMarkWaiting")}
                    </Button>
                    <Button
                      className="ticket-send-menu__item"
                      disabled={disabled}
                      onClick={() =>
                        void replyForm.handleSubmit((values) =>
                          submitReply(values, "resolved"),
                        )()
                      }
                      type="button"
                    >
                      <CheckCircle2 aria-hidden="true" size={14} />
                      {t("sendAndMarkResolved")}
                    </Button>
                  </fieldset>
                ) : null}
              </div>
            </div>
          </div>
          {replyForm.formState.errors.body ? (
            <p
              className="ticket-form-alert"
              id="ticket-public-reply-validation"
              role="alert"
            >
              {t("replyInvalid")}
            </p>
          ) : null}
          {replyError ? (
            <p
              className="ticket-form-alert"
              id="ticket-public-reply-error"
              role="alert"
            >
              {replyError}
            </p>
          ) : null}
          {replySent ? (
            <p className="ticket-reply-success" role="status">
              {t("replySent")}
            </p>
          ) : null}
        </form>
      ) : (
        <form
          aria-labelledby="ticket-note-tab"
          className="ticket-reply-panel ticket-reply-panel--note"
          key="internal-note-panel"
          onSubmit={noteForm.handleSubmit(submitNote)}
          role="tabpanel"
        >
          <div className="ticket-reply-box ticket-reply-box--note">
            <label className="ticket-sr-only" htmlFor="ticket-internal-note">
              {t("internalNote")}
            </label>
            <Textarea
              aria-describedby="ticket-internal-note-hint ticket-internal-note-validation ticket-internal-note-error"
              aria-invalid={Boolean(
                noteForm.formState.errors.body || noteError,
              )}
              disabled={noteDisabled}
              id="ticket-internal-note"
              maxLength={4000}
              placeholder={t("internalNotePlaceholder")}
              rows={4}
              {...noteForm.register("body")}
            />
            <div className="ticket-reply-foot">
              <span
                className="ticket-reply-hint"
                id="ticket-internal-note-hint"
              >
                <LockKeyhole aria-hidden="true" size={13} />
                {t("internalNoteHint")}
              </span>
              <span aria-live="polite" className="ticket-reply-count">
                {noteBody.length} / 4000
              </span>
              <Button
                className="ticket-button ticket-button--primary"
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
              className="ticket-form-alert"
              id="ticket-internal-note-validation"
              role="alert"
            >
              {t("internalNoteInvalid")}
            </p>
          ) : null}
          {noteError ? (
            <p
              className="ticket-form-alert"
              id="ticket-internal-note-error"
              role="alert"
            >
              {noteError}
            </p>
          ) : null}
          {noteSent ? (
            <p className="ticket-reply-success" role="status">
              {t("internalNoteSent")}
            </p>
          ) : null}
        </form>
      )}
      <dialog
        aria-describedby="ticket-reply-suggestion-dialog-description"
        aria-labelledby="ticket-reply-suggestion-dialog-title"
        className="ticket-confirm-dialog"
        onCancel={(event) => {
          event.preventDefault();
          setPendingSuggestedReply(null);
        }}
        ref={replaceSuggestionDialogRef}
      >
        <h2 id="ticket-reply-suggestion-dialog-title">
          {tAnalysis("replaceTitle")}
        </h2>
        <p id="ticket-reply-suggestion-dialog-description">
          {tAnalysis("replaceDescription")}
        </p>
        <div className="ticket-confirm-dialog__actions">
          <Button
            className="ticket-button ticket-button--quiet"
            onClick={() => setPendingSuggestedReply(null)}
            type="button"
          >
            {tAnalysis("cancel")}
          </Button>
          <Button
            className="ticket-button ticket-button--primary"
            onClick={() => {
              if (pendingSuggestedReply === null) return;
              replyForm.setValue("body", pendingSuggestedReply, {
                shouldDirty: true,
              });
              replyForm.clearErrors("body");
              setReplySuggestionApplied(true);
              setPendingSuggestedReply(null);
              setFocusReplyAfterSuggestion(true);
            }}
            type="button"
          >
            {tAnalysis("replaceDraft")}
          </Button>
        </div>
      </dialog>
    </section>
  );
}
