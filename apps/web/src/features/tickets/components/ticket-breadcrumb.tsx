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
    <nav aria-label={t("breadcrumb")} className="desk-breadcrumb">
      <Link href="/desk/tickets">{t("tickets")}</Link>
      <span aria-hidden="true" className="desk-breadcrumb__separator">
        /
      </span>
      <span aria-current="page" className="desk-breadcrumb__current">
        {detailTicket.data?.ticket.number}
      </span>
    </nav>
  );
}
