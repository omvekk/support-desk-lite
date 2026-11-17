"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { ticketDetailQueryOptions } from "../queries";

/**
 * The workspace shell renders this feature-owned slot only on staff detail
 * routes, so shared navigation does not depend on ticket implementation.
 */
export function TicketDetailBreadcrumb() {
  const t = useTranslations("workspace");
  const pathname = usePathname();
  const currentUser = useQuery(currentUserQueryOptions());
  const ticketId = pathname.match(/^\/desk\/tickets\/([^/]+)$/)?.[1] ?? "";
  const userId = currentUser.data?.id ?? "";
  const detailTicket = useQuery({
    ...ticketDetailQueryOptions(userId, ticketId),
    enabled: false,
  });

  return (
    <nav
      aria-label={t("breadcrumb")}
      className="desk-breadcrumb flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground"
    >
      <Link
        className="no-underline hover:text-foreground hover:underline hover:underline-offset-[3px]"
        href="/desk/tickets"
      >
        {t("tickets")}
      </Link>
      <span
        aria-hidden="true"
        className="desk-breadcrumb__separator text-breadcrumb-separator"
      >
        /
      </span>
      <span
        aria-current="page"
        className="desk-breadcrumb__current font-mono text-[12.5px] font-medium text-[var(--ink-2)]"
      >
        {detailTicket.data?.ticket.number}
      </span>
    </nav>
  );
}
