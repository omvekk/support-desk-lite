"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  type CreateTicketRequest,
  createTicketRequestSchema,
} from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  LifeBuoy,
  LoaderCircle,
  LockKeyhole,
  MessageSquare,
  Send,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { clientEnv } from "@/config/env.client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { ApiHttpError, ApiNetworkError } from "@/lib/api/http-client";
import { invalidateTicketLists } from "../query-keys";
import { createTicket } from "../requests";
import "./ticket-workflows.css";

export function TicketCreateWorkspace() {
  const t = useTranslations("tickets");
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUser = useQuery(currentUserQueryOptions());
  const businessWritesAllowed =
    currentUser.data?.businessWritesAllowed ?? false;
  const [submitError, setSubmitError] = useState<string | undefined>();
  const form = useForm<CreateTicketRequest>({
    defaultValues: { subject: "", description: "" },
    resolver: zodResolver(createTicketRequestSchema),
    mode: "onSubmit",
  });
  const mutation = useMutation({
    mutationFn: (values: CreateTicketRequest) =>
      createTicket(clientEnv.NEXT_PUBLIC_API_URL, values),
    onSuccess: async (created) => {
      const userId = currentUser.data?.id;
      if (userId) {
        await invalidateTicketLists(queryClient, userId);
      }
      router.push(`/portal/tickets/${created.id}`);
    },
    onError: (error: unknown) => {
      if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
        setSubmitError(t("errors.readOnly"));
      } else if (error instanceof ApiHttpError && error.status === 401) {
        setSubmitError(t("errors.sessionExpired"));
      } else if (error instanceof ApiHttpError && error.status === 403) {
        setSubmitError(t("errors.forbidden"));
      } else if (error instanceof ApiNetworkError) {
        setSubmitError(t("errors.network"));
      } else {
        setSubmitError(t("errors.submit"));
      }
    },
  });
  const subject = form.watch("subject");
  const description = form.watch("description");
  const disabled =
    !businessWritesAllowed || currentUser.isPending || mutation.isPending;

  function submit(values: CreateTicketRequest) {
    setSubmitError(undefined);
    mutation.mutate({
      subject: values.subject.trim(),
      description: values.description.trim(),
    });
  }

  return (
    <main className="mx-auto w-full max-w-[1080px] flex-1 px-6 pt-[30px] pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]">
      {!businessWritesAllowed ? (
        <div className="ticket-readonly-banner" role="status">
          <LockKeyhole aria-hidden="true" size={16} />
          <span>
            <strong>{t("readOnlyTitle")}</strong> {t("readOnlyBanner")}{" "}
            <Link href="/portal/tickets">{t("readOnlyReturn")}</Link>
          </span>
        </div>
      ) : null}
      <div className="portal-head ticket-create-heading">
        <div>
          <p className="ticket-back-link">
            <Link href="/portal/tickets">
              <ArrowLeft aria-hidden="true" size={14} />
              {t("backToTickets")}
            </Link>
          </p>
          <h1>{t("createHeading")}</h1>
          <p className="portal-sub mt-[5px] text-[14px] text-muted">
            {t("createIntro")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_296px] items-start gap-5 max-[1024px]:grid-cols-1">
        <section
          aria-labelledby="ticket-create-form-title"
          className="ticket-card"
        >
          <header className="ticket-card__head">
            <MessageSquare aria-hidden="true" size={16} />
            <h2 id="ticket-create-form-title">{t("issueDetails")}</h2>
            <span className="ticket-card__spacer" />
            <span className="ticket-soft-tag">{t("completionTime")}</span>
          </header>
          <form onSubmit={form.handleSubmit(submit)}>
            <fieldset className="ticket-create-fields" disabled={disabled}>
              <legend className="ticket-sr-only">{t("issueDetails")}</legend>
              {submitError ? (
                <p className="ticket-form-alert" role="alert">
                  {submitError}
                </p>
              ) : null}
              <div className="ticket-field">
                <div className="ticket-field__label-row">
                  <label htmlFor="ticket-subject">
                    {t("subjectLabel")} <span aria-hidden="true">*</span>
                  </label>
                  <span className="ticket-field__count" aria-live="polite">
                    {subject.length} / 120
                  </span>
                </div>
                <Input
                  aria-describedby="ticket-subject-hint ticket-subject-error"
                  aria-invalid={Boolean(form.formState.errors.subject)}
                  autoComplete="off"
                  id="ticket-subject"
                  maxLength={120}
                  placeholder={t("subjectPlaceholder")}
                  {...form.register("subject")}
                />
                <span className="ticket-field__hint" id="ticket-subject-hint">
                  {t("subjectHint")}
                </span>
                {form.formState.errors.subject ? (
                  <span
                    className="ticket-field__error"
                    id="ticket-subject-error"
                  >
                    {t("subjectInvalid")}
                  </span>
                ) : null}
              </div>
              <div className="ticket-field">
                <div className="ticket-field__label-row">
                  <label htmlFor="ticket-description">
                    {t("descriptionLabel")} <span aria-hidden="true">*</span>
                  </label>
                  <span className="ticket-field__count" aria-live="polite">
                    {description.length} / 2000
                  </span>
                </div>
                <Textarea
                  aria-describedby="ticket-description-hint ticket-description-error"
                  aria-invalid={Boolean(form.formState.errors.description)}
                  id="ticket-description"
                  maxLength={2000}
                  placeholder={t("descriptionPlaceholder")}
                  rows={7}
                  {...form.register("description")}
                />
                <span
                  className="ticket-field__hint"
                  id="ticket-description-hint"
                >
                  {t("privacyHint")}
                </span>
                {form.formState.errors.description ? (
                  <span
                    className="ticket-field__error"
                    id="ticket-description-error"
                  >
                    {t("descriptionInvalid")}
                  </span>
                ) : null}
              </div>
              <div className="ticket-notice ticket-notice--accent">
                <LifeBuoy aria-hidden="true" size={15} />
                <p>{t("createNotice")}</p>
              </div>
            </fieldset>
            <div className="ticket-form-actions">
              <Link
                className="ticket-button ticket-button--quiet"
                href="/portal/tickets"
              >
                {t("cancel")}
              </Link>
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
                {mutation.isPending ? t("submitting") : t("submit")}
              </Button>
            </div>
          </form>
        </section>

        <aside className="ticket-guide-stack">
          <section className="ticket-card">
            <header className="ticket-card__head">
              <LifeBuoy aria-hidden="true" size={16} />
              <h2>{t("whatNext")}</h2>
            </header>
            <div className="ticket-guide-list">
              <div className="ticket-guide-item">
                <span className="ticket-guide-icon ticket-guide-icon--accent">
                  <Users aria-hidden="true" size={14} />
                </span>
                <div>
                  <h3>{t("automaticAssignment")}</h3>
                  <p>{t("assignmentDescription")}</p>
                </div>
              </div>
              <div className="ticket-guide-item">
                <span className="ticket-guide-icon">
                  <MessageSquare aria-hidden="true" size={14} />
                </span>
                <div>
                  <h3>{t("ticketConversation")}</h3>
                  <p>{t("conversationDescription")}</p>
                </div>
              </div>
            </div>
          </section>
          <section className="ticket-card ticket-privacy-card">
            <div className="ticket-guide-list">
              <h2>{t("privacyTitle")}</h2>
              <p>{t("privacyDescription")}</p>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
