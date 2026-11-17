"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  type CreateTicketRequest,
  createTicketRequestSchema,
} from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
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
import {
  ticketButtonPrimaryClass,
  ticketButtonQuietClass,
} from "./ticket-button-classes";
import {
  ticketAccentNoticeClass,
  ticketCardClass,
  ticketCardHeadClass,
  ticketNoticeClass,
  ticketSoftTagClass,
} from "./ticket-card-classes";

/**
 * Creation page. Layout hooks (`ticket-*`) stay on the markup for the existing
 * browser journeys; the visual treatment replaces the deleted
 * `ticket-workflows.css`. The field input strings reproduce the old
 * `.ticket-field input/textarea` rendering (39px minimum, 7px radius, accent
 * focus ring) on top of the shared Input/Textarea primitives.
 */
const readonlyBannerClass =
  "ticket-readonly-banner mb-5 flex items-start gap-2 rounded-[8px] border border-warning-line bg-warning-soft px-[13px] py-[11px] text-[12.5px] leading-[1.55] text-warning [&>svg]:mt-px [&>svg]:flex-none [&_strong]:font-[650] [&_a]:font-[550] [&_a]:text-inherit [&_a]:underline [&_a]:underline-offset-2";

const createHeadingClass =
  "ticket-create-heading mb-5 [&_h1]:text-[clamp(22px,2.4vw,28px)] [&_h1]:font-semibold [&_h1]:tracking-[-0.02em] [&_h1]:leading-[1.25] [&_h1]:text-foreground";

const backLinkClass =
  "ticket-back-link mb-1.5 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-1 [&_a]:text-[12.5px] [&_a]:text-muted-foreground [&_a]:no-underline hover:[&_a]:text-foreground";

const createFieldsClass =
  "ticket-create-fields m-0 grid min-w-0 gap-4 border-0 p-[18px_20px] disabled:opacity-[0.68] [@media(max-width:620px)]:p-4";

const fieldClass = "ticket-field grid min-w-0 gap-1.5";

const fieldLabelRowClass =
  "ticket-field__label-row flex items-center gap-2 [&_label]:flex-1 [&_label]:text-[13px] [&_label]:font-[550] [&_label]:text-secondary-foreground [&_label_span]:text-danger";

const fieldCountClass =
  "ticket-field__count font-mono text-[11px] tabular-nums text-[var(--muted-2)]";

const fieldControlClass =
  "min-h-[39px] w-full rounded-[7px] border-input bg-card px-[11px] py-[9px] text-[13px]! leading-[1.5]! shadow-none transition-[border-color,box-shadow] duration-[140ms] placeholder:text-[color:var(--placeholder-ink)] focus:border-primary! focus:ring-[3px] focus:ring-[rgb(13_107_92/0.11)] focus:outline-none! focus-visible:border-primary! focus-visible:ring-[3px] focus-visible:ring-[rgb(13_107_92/0.11)] focus-visible:outline-none! aria-invalid:border-danger aria-invalid:ring-3 aria-invalid:ring-destructive/20 disabled:bg-card";

const fieldTextareaClass = `${fieldControlClass} min-h-[190px] resize-y`;

const fieldHintClass =
  "ticket-field__hint text-[11.5px] leading-[1.45] text-[var(--muted-2)]";

const fieldErrorClass =
  "ticket-field__error text-[11.5px] leading-[1.45] text-danger";

const formAlertClass =
  "ticket-form-alert m-0 rounded-[7px] border border-form-alert-line bg-form-alert-bg px-[11px] py-[9px] text-[12px] leading-[1.5] text-danger";

const accentNoticeClass = cn(ticketNoticeClass, ticketAccentNoticeClass);

const formActionsClass =
  "ticket-form-actions flex items-center justify-end gap-2 border-t border-line-soft bg-surface-actions px-5 py-[13px] [@media(max-width:620px)]:px-4 [@media(max-width:620px)]:py-3 [@media(max-width:620px)]:[&_.ticket-button]:flex-1";

const guideStackClass = "ticket-guide-stack grid gap-3.5";

const guideListClass = "ticket-guide-list grid gap-[13px] px-4 py-[15px]";

const guideItemClass =
  "ticket-guide-item flex items-start gap-[9px] [&_h3]:text-[12.5px] [&_h3]:font-semibold [&_h3]:leading-[1.45] [&_h3]:text-foreground [&_p]:mt-0.5 [&_p]:text-[11.5px] [&_p]:leading-[1.55] [&_p]:text-muted-foreground";

const guideIconClass =
  "ticket-guide-icon grid size-[26px] flex-none place-items-center rounded-[7px] border border-border bg-secondary text-muted-foreground";

const guideIconAccentClass = cn(
  guideIconClass,
  "ticket-guide-icon--accent border-accent-line bg-accent-soft text-accent-foreground",
);

const privacyCardClass =
  "ticket-privacy-card [&_h2]:text-[12.5px] [&_h2]:font-semibold [&_h2]:leading-[1.45] [&_h2]:text-foreground [&_p]:mt-0.5 [&_p]:text-[11.5px] [&_p]:leading-[1.55] [&_p]:text-muted-foreground";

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
        <div className={readonlyBannerClass} role="status">
          <LockKeyhole aria-hidden="true" size={16} />
          <span>
            <strong>{t("readOnlyTitle")}</strong> {t("readOnlyBanner")}{" "}
            <Link href="/portal/tickets">{t("readOnlyReturn")}</Link>
          </span>
        </div>
      ) : null}
      <div className={`portal-head ${createHeadingClass}`}>
        <div>
          <p className={backLinkClass}>
            <Link href="/portal/tickets">
              <ArrowLeft aria-hidden="true" size={14} />
              {t("backToTickets")}
            </Link>
          </p>
          <h1>{t("createHeading")}</h1>
          <p className="portal-sub mt-[5px] text-[14px] text-muted-foreground">
            {t("createIntro")}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_296px] items-start gap-5 max-[1024px]:grid-cols-1">
        <section
          aria-labelledby="ticket-create-form-title"
          className={ticketCardClass}
        >
          <header className={ticketCardHeadClass}>
            <MessageSquare aria-hidden="true" size={16} />
            <h2 id="ticket-create-form-title">{t("issueDetails")}</h2>
            <span className="ticket-card__spacer flex-1" />
            <span className={ticketSoftTagClass}>{t("completionTime")}</span>
          </header>
          <form onSubmit={form.handleSubmit(submit)}>
            <fieldset className={createFieldsClass} disabled={disabled}>
              <legend className="sr-only">{t("issueDetails")}</legend>
              {submitError ? (
                <p className={formAlertClass} role="alert">
                  {submitError}
                </p>
              ) : null}
              <div className={fieldClass}>
                <div className={fieldLabelRowClass}>
                  <label htmlFor="ticket-subject">
                    {t("subjectLabel")} <span aria-hidden="true">*</span>
                  </label>
                  <span className={fieldCountClass} aria-live="polite">
                    {subject.length} / 120
                  </span>
                </div>
                <Input
                  aria-describedby="ticket-subject-hint ticket-subject-error"
                  aria-invalid={Boolean(form.formState.errors.subject)}
                  autoComplete="off"
                  className={fieldControlClass}
                  id="ticket-subject"
                  maxLength={120}
                  placeholder={t("subjectPlaceholder")}
                  {...form.register("subject")}
                />
                <span className={fieldHintClass} id="ticket-subject-hint">
                  {t("subjectHint")}
                </span>
                {form.formState.errors.subject ? (
                  <span className={fieldErrorClass} id="ticket-subject-error">
                    {t("subjectInvalid")}
                  </span>
                ) : null}
              </div>
              <div className={fieldClass}>
                <div className={fieldLabelRowClass}>
                  <label htmlFor="ticket-description">
                    {t("descriptionLabel")} <span aria-hidden="true">*</span>
                  </label>
                  <span className={fieldCountClass} aria-live="polite">
                    {description.length} / 2000
                  </span>
                </div>
                <Textarea
                  aria-describedby="ticket-description-hint ticket-description-error"
                  aria-invalid={Boolean(form.formState.errors.description)}
                  className={fieldTextareaClass}
                  id="ticket-description"
                  maxLength={2000}
                  placeholder={t("descriptionPlaceholder")}
                  rows={7}
                  {...form.register("description")}
                />
                <span className={fieldHintClass} id="ticket-description-hint">
                  {t("privacyHint")}
                </span>
                {form.formState.errors.description ? (
                  <span
                    className={fieldErrorClass}
                    id="ticket-description-error"
                  >
                    {t("descriptionInvalid")}
                  </span>
                ) : null}
              </div>
              <div className={accentNoticeClass}>
                <LifeBuoy aria-hidden="true" size={15} />
                <p>{t("createNotice")}</p>
              </div>
            </fieldset>
            <div className={formActionsClass}>
              <Link className={ticketButtonQuietClass} href="/portal/tickets">
                {t("cancel")}
              </Link>
              <Button
                className={ticketButtonPrimaryClass}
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

        <aside className={guideStackClass}>
          <section className={ticketCardClass}>
            <header className={ticketCardHeadClass}>
              <LifeBuoy aria-hidden="true" size={16} />
              <h2>{t("whatNext")}</h2>
            </header>
            <div className={guideListClass}>
              <div className={guideItemClass}>
                <span className={guideIconAccentClass}>
                  <Users aria-hidden="true" size={14} />
                </span>
                <div>
                  <h3>{t("automaticAssignment")}</h3>
                  <p>{t("assignmentDescription")}</p>
                </div>
              </div>
              <div className={guideItemClass}>
                <span className={guideIconClass}>
                  <MessageSquare aria-hidden="true" size={14} />
                </span>
                <div>
                  <h3>{t("ticketConversation")}</h3>
                  <p>{t("conversationDescription")}</p>
                </div>
              </div>
            </div>
          </section>
          <section className={cn(ticketCardClass, privacyCardClass)}>
            <div className={guideListClass}>
              <h2>{t("privacyTitle")}</h2>
              <p>{t("privacyDescription")}</p>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
