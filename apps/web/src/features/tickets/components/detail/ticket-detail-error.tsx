"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

export function TicketDetailError({
  kind,
  error,
}: {
  kind: "customer" | "support";
  error: Error | null;
}) {
  const t = useTranslations("tickets");

  return (
    <main
      className={
        kind === "customer"
          ? "mx-auto w-full max-w-[1080px] flex-1 px-6 pt-[30px] pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]"
          : "mx-auto w-full flex-1 px-6 pt-[26px] pb-[52px] max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-11"
      }
    >
      <section className="ticket-error-card" role="alert">
        <h1>
          {error && "status" in error && error.status === 404
            ? t("notFound")
            : t("loadError")}
        </h1>
        <Link
          className="ticket-button ticket-button--quiet"
          href={kind === "customer" ? "/portal/tickets" : "/desk/tickets"}
        >
          <ArrowLeft aria-hidden="true" size={14} />
          {t("backToTickets")}
        </Link>
      </section>
    </main>
  );
}
