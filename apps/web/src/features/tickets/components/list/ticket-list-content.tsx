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

const stateClass =
  "ticket-list-state grid min-h-[190px] content-center justify-items-center gap-[9px] rounded-[14px] border border-border bg-card p-[35px_24px] text-center text-muted-foreground";

const stateMessageClass = "max-w-[360px] text-[13px] leading-[1.6]";

const secondaryButtonClass =
  "ticket-list-secondary-button mt-0.5 inline-flex min-h-8 cursor-pointer bg-clip-border items-center justify-center gap-1.5 rounded-[6px] border-border bg-card px-2.5 text-[12px]! text-secondary-foreground hover:bg-secondary hover:text-secondary-foreground";

const loadingSpinnerClass =
  "ticket-list-spinner size-[17px] rounded-full border-2 border-border border-t-primary animate-[spin_800ms_linear_infinite] motion-reduce:[animation-duration:0.001ms]";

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
      <section className={stateClass} role="alert">
        <p className={stateMessageClass}>{t("list.loadError")}</p>
        <Button
          variant="outline"
          className={secondaryButtonClass}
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
    return <TicketListContentLoading />;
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

export function TicketListContentLoading() {
  const t = useTranslations("tickets");

  return (
    <section aria-live="polite" className={stateClass} role="status">
      <span className={loadingSpinnerClass} />
      {t("list.loading")}
    </section>
  );
}
