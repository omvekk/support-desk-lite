"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  type CreatePublicReplyRequest,
  createPublicReplyRequestSchema,
} from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, LockKeyhole, Send, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { clientEnv } from "@/config/env.client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { ApiHttpError, ApiNetworkError } from "@/lib/api/http-client";
import { invalidateTicketData } from "../../query-keys";
import { sendPublicReply } from "../../requests";
import { ticketButtonPrimaryFootClass } from "../ticket-button-classes";
import {
  composerAlertClass,
  composerSectionClass,
  composerSuccessClass,
  replyBoxClass,
  replyCountClass,
  replyFootClass,
  replyHintClass,
  replyTextareaClass,
} from "./composer-classes";

export function PublicReplyComposer({
  ticketId,
  status,
  kind,
}: {
  ticketId: string;
  status: string;
  kind: "customer" | "support";
}) {
  const t = useTranslations("tickets");
  const queryClient = useQueryClient();
  const currentUser = useQuery(currentUserQueryOptions());
  const userId = currentUser.data?.id;
  const isClosed = status === "closed";
  const writesAllowed = currentUser.data?.businessWritesAllowed ?? false;
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const form = useForm<CreatePublicReplyRequest>({
    defaultValues: { body: "" },
    resolver: zodResolver(createPublicReplyRequestSchema),
    mode: "onSubmit",
  });
  const body = form.watch("body");
  const mutation = useMutation({
    mutationFn: (values: CreatePublicReplyRequest) =>
      sendPublicReply(clientEnv.NEXT_PUBLIC_API_URL, ticketId, values),
    onSuccess: async () => {
      setSubmitError(undefined);
      setSent(true);
      form.reset({ body: "" });
      await invalidateTicketData(queryClient, userId ?? "", ticketId);
    },
    onError: (error: unknown) => {
      setSent(false);
      if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
        setSubmitError(t("errors.replyReadOnly"));
      } else if (error instanceof ApiHttpError && error.status === 401) {
        setSubmitError(t("errors.sessionExpired"));
      } else if (error instanceof ApiHttpError && error.status === 403) {
        setSubmitError(t("errors.replyForbidden"));
      } else if (error instanceof ApiHttpError && error.status === 409) {
        setSubmitError(t("errors.replyConflict"));
      } else if (error instanceof ApiNetworkError) {
        setSubmitError(t("errors.network"));
      } else {
        setSubmitError(t("errors.reply"));
      }
    },
  });
  const disabled =
    isClosed || !writesAllowed || currentUser.isPending || mutation.isPending;
  const placeholder =
    kind === "customer" &&
    (status === "resolved" || status === "waiting_customer")
      ? t("replyReopensPlaceholder")
      : t(
          kind === "customer" ? "customerReplyPlaceholder" : "replyPlaceholder",
        );

  if (isClosed) {
    return (
      <div
        className="ticket-readonly-composer flex items-start gap-[9px] border-t border-warning-line bg-warning-soft px-5 py-[14px] text-[12.5px] leading-[1.55] text-warning [&>svg]:mt-px [&>svg]:flex-none [&_p]:m-0 [&_strong]:font-[650]"
        role="status"
      >
        <LockKeyhole aria-hidden="true" size={16} />
        <p>
          <strong>{t("closedReplyTitle")}</strong> {t("closedReplyDescription")}
        </p>
      </div>
    );
  }

  if (!writesAllowed && !currentUser.isPending) {
    return (
      <div
        className="ticket-readonly-composer flex items-start gap-[9px] border-t border-warning-line bg-warning-soft px-5 py-[14px] text-[12.5px] leading-[1.55] text-warning [&>svg]:mt-px [&>svg]:flex-none [&_p]:m-0 [&_strong]:font-[650]"
        role="status"
      >
        <LockKeyhole aria-hidden="true" size={16} />
        <p>
          <strong>{t("readOnlyTitle")}</strong> {t("replyReadOnlyDescription")}
        </p>
      </div>
    );
  }

  function submit(values: CreatePublicReplyRequest) {
    setSubmitError(undefined);
    setSent(false);
    mutation.mutate({ body: values.body.trim() });
  }

  return (
    <form
      aria-label={t("replyLabel")}
      className={composerSectionClass}
      onSubmit={form.handleSubmit(submit)}
    >
      <div className={replyBoxClass}>
        <label className="sr-only" htmlFor="ticket-public-reply">
          {t("replyLabel")}
        </label>
        <Textarea
          aria-describedby="ticket-public-reply-hint ticket-public-reply-validation ticket-public-reply-error"
          aria-invalid={Boolean(form.formState.errors.body || submitError)}
          className={replyTextareaClass}
          disabled={disabled}
          id="ticket-public-reply"
          maxLength={4000}
          placeholder={placeholder}
          rows={4}
          {...form.register("body")}
        />
        <div className={replyFootClass()}>
          <span className={replyHintClass} id="ticket-public-reply-hint">
            <ShieldCheck aria-hidden="true" size={13} />
            {t(kind === "customer" ? "replyLabel" : "replyHint")}
          </span>
          <span className={replyCountClass} aria-live="polite">
            {body.length} / 4000
          </span>
          <Button
            className={ticketButtonPrimaryFootClass}
            disabled={disabled}
            aria-busy={mutation.isPending}
            aria-live="polite"
            type="submit"
          >
            {mutation.isPending ? (
              <LoaderCircle
                aria-hidden="true"
                className="request-spinner"
                size={14}
              />
            ) : (
              <Send aria-hidden="true" size={14} />
            )}
            {mutation.isPending ? t("sendingReply") : t("sendReply")}
          </Button>
        </div>
      </div>
      {form.formState.errors.body ? (
        <p
          className={composerAlertClass}
          id="ticket-public-reply-validation"
          role="alert"
        >
          {t("replyInvalid")}
        </p>
      ) : null}
      {submitError ? (
        <p
          className={composerAlertClass}
          id="ticket-public-reply-error"
          role="alert"
        >
          {submitError}
        </p>
      ) : null}
      {sent ? (
        <p className={composerSuccessClass} role="status">
          {t("replySent")}
        </p>
      ) : null}
    </form>
  );
}
