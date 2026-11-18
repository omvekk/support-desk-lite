"use client";

import { ArrowLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ticketButtonQuietClass } from "../ticket-button-classes";

export function TicketDetailError({
  kind,
  error,
  isRetrying = false,
  onRetry,
}: {
  kind: "customer" | "support";
  error: Error | null;
  isRetrying?: boolean;
  onRetry?: () => void;
}) {
  const t = useTranslations("tickets");

  const showRetry = Boolean(onRetry);

  return (
    <main
      className={
        kind === "customer"
          ? "mx-auto w-full max-w-[1080px] flex-1 px-6 pt-[30px] pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]"
          : "mx-auto w-full flex-1 px-6 pt-[26px] pb-[52px] max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-11"
      }
    >
      <section
        className="ticket-error-card mx-auto my-[70px] grid max-w-[540px] justify-items-start gap-3.5 rounded-[10px] border border-border bg-card p-6 [&_h1]:text-[17px] [&_h1]:font-semibold"
        role="alert"
      >
        <h1>
          {error && "status" in error && error.status === 404
            ? t("notFound")
            : t("loadError")}
        </h1>
        {showRetry ? (
          <Button
            className={ticketButtonQuietClass}
            aria-busy={isRetrying}
            aria-live="polite"
            disabled={isRetrying}
            onClick={onRetry}
            type="button"
          >
            {isRetrying ? (
              <LoaderCircle
                aria-hidden="true"
                className="request-spinner"
                size={14}
              />
            ) : null}
            {isRetrying ? t("list.retrying") : t("list.retry")}
          </Button>
        ) : null}
        <Link
          className={ticketButtonQuietClass}
          href={kind === "customer" ? "/portal/tickets" : "/desk/tickets"}
        >
          <ArrowLeft aria-hidden="true" size={14} />
          {t("backToTickets")}
        </Link>
      </section>
    </main>
  );
}
