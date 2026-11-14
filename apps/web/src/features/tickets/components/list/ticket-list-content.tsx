"use client";

import type { TicketList } from "@repo/contracts";
import { RotateCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { TicketListEmpty } from "./ticket-list-empty";
import { TicketListFooter } from "./ticket-list-footer";
import { TicketListPagination } from "./ticket-list-pagination";
import { TicketListPortalList } from "./ticket-list-portal-list";
import { TicketListTable } from "./ticket-list-table";

/**
 * Dispatches the list result: error -> loading -> empty -> role rows. Each
 * row branch keeps the footer inside its card and pagination outside it.
 */
export function TicketListContent({
  customer,
  error,
  filtered,
  isFetching,
  onRetry,
  canCreate,
  data,
  page,
  totalItems,
  totalPages,
  firstItem,
  lastItem,
  onPage,
}: {
  customer: boolean;
  error: boolean;
  filtered: boolean;
  isFetching: boolean;
  onRetry: () => void;
  canCreate: boolean;
  data: TicketList | undefined;
  page: number;
  totalItems: number;
  totalPages: number;
  firstItem: number;
  lastItem: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("tickets");
  const locale = useLocale();

  if (error) {
    return (
      <section className="ticket-list-state" role="alert">
        <p>{t("list.loadError")}</p>
        <Button
          variant="outline"
          className="ticket-list-secondary-button"
          aria-busy={isFetching}
          aria-live="polite"
          disabled={isFetching}
          onClick={onRetry}
          type="button"
        >
          <RotateCw
            aria-hidden="true"
            className={isFetching ? "request-spinner" : undefined}
            size={14}
          />
          {isFetching ? t("list.retrying") : t("list.retry")}
        </Button>
      </section>
    );
  }

  if (!data) {
    return (
      <section aria-live="polite" className="ticket-list-state" role="status">
        <span className="ticket-list-spinner" />
        {t("list.loading")}
      </section>
    );
  }

  if (data.items.length === 0) {
    return (
      <TicketListEmpty
        canCreate={canCreate}
        customer={customer}
        filtered={filtered}
      />
    );
  }

  const footer = (
    <TicketListFooter
      firstItem={firstItem}
      lastItem={lastItem}
      locale={locale}
      totalItems={totalItems}
    />
  );
  const pagination = (
    <TicketListPagination page={page} totalPages={totalPages} onPage={onPage} />
  );

  return customer ? (
    <>
      <TicketListPortalList data={data} isFetching={isFetching}>
        {footer}
      </TicketListPortalList>
      {pagination}
    </>
  ) : (
    <>
      <TicketListTable data={data} isFetching={isFetching}>
        {footer}
      </TicketListTable>
      {pagination}
    </>
  );
}
