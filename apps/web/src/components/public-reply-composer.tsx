"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  type CreatePublicReplyRequest,
  createPublicReplyRequestSchema,
} from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LoaderCircle,
  LockKeyhole,
  MessageSquare,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { clientEnv } from "@/config/env.client";
import {
  ApiHttpError,
  ApiNetworkError,
  sendPublicReply,
} from "@/lib/api-client";
import { currentUserQueryOptions } from "@/lib/current-user-query";
import {
  ticketDetailQueryKey,
  ticketListQueryKey,
  ticketMessagesQueryKey,
} from "@/lib/ticket-query";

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
      : t("replyPlaceholder");

  if (isClosed) {
    return (
      <div className="ticket-readonly-composer" role="status">
        <LockKeyhole aria-hidden="true" size={16} />
        <p>
          <strong>{t("closedReplyTitle")}</strong> {t("closedReplyDescription")}
        </p>
      </div>
    );
  }

  if (!writesAllowed && !currentUser.isPending) {
    return (
      <div className="ticket-readonly-composer" role="status">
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
      className="ticket-reply-composer"
      onSubmit={form.handleSubmit(submit)}
    >
      <div className="ticket-reply-tab" aria-current="true">
        <MessageSquare aria-hidden="true" size={13} />
        {t("replyLabel")}
      </div>
      <div className="ticket-reply-box">
        <label className="ticket-sr-only" htmlFor="ticket-public-reply">
          {t("replyLabel")}
        </label>
        <Textarea
          aria-describedby="ticket-public-reply-hint ticket-public-reply-validation ticket-public-reply-error"
          aria-invalid={Boolean(form.formState.errors.body || submitError)}
          disabled={disabled}
          id="ticket-public-reply"
          maxLength={4000}
          placeholder={placeholder}
          rows={4}
          {...form.register("body")}
        />
        <div className="ticket-reply-foot">
          <span className="ticket-reply-hint" id="ticket-public-reply-hint">
            <ShieldCheck aria-hidden="true" size={13} />
            {t("replyHint")}
          </span>
          <span className="ticket-reply-count" aria-live="polite">
            {body.length} / 4000
          </span>
          <Button
            className="ticket-button ticket-button--primary"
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
          className="ticket-form-alert"
          id="ticket-public-reply-validation"
          role="alert"
        >
          {t("replyInvalid")}
        </p>
      ) : null}
      {submitError ? (
        <p
          className="ticket-form-alert"
          id="ticket-public-reply-error"
          role="alert"
        >
          {submitError}
        </p>
      ) : null}
      {sent ? (
        <p className="ticket-reply-success" role="status">
          {t("replySent")}
        </p>
      ) : null}
    </form>
  );
}
