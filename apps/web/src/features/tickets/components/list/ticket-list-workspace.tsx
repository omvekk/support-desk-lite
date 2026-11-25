"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { currentUserQueryOptions } from "@/features/auth/queries";
import {
  TicketListContent,
  TicketListContentLoading,
} from "./ticket-list-content";
import { TicketListControls } from "./ticket-list-controls";
import { TicketStatusFilters } from "./ticket-status-filters";
import { useTicketListFilters } from "./use-ticket-list-filters";
import { useTicketListResult } from "./use-ticket-list-result";

const pageHeadingClass =
  "text-[clamp(22px,2.4vw,28px)] font-semibold tracking-[-0.02em] leading-[1.25]";
const readonlyBannerClass =
  "ticket-list-readonly mb-5 rounded-[8px] border border-warning-line bg-warning-soft px-3 py-[10px] text-[12.5px] leading-[1.55] text-amber-deep";
const customerPrimaryLinkClass =
  "workspace-primary-link ml-auto inline-flex min-h-9 items-center justify-center rounded-[7px] bg-clip-border bg-foreground px-3 text-[13px] font-[550] text-white no-underline hover:bg-[var(--ink-2)] motion-reduce:transition-none";

/**
 * Role page shell for the Customer Portal and Support Desk ticket lists.
 * Interaction state lives in useTicketListFilters; list reads and scoped
 * snapshots live in useTicketListResult. This component only lays out the
 * shared list surfaces.
 */
export function TicketListWorkspace({
  customer,
  initialAssigneeId,
}: {
  customer: boolean;
  initialAssigneeId?: string | null;
}) {
  const t = useTranslations("tickets");
  const tw = useTranslations("workspace");
  const currentUser = useQuery(currentUserQueryOptions());
  const userId = currentUser.data?.id ?? "";
  const role = currentUser.data?.role;
  const identityKey = userId && role ? `${userId}:${role}` : null;

  const {
    filters,
    page,
    setPage,
    requestFilters,
    updateFilters,
    clearFilters,
    hasActiveFilters,
    canReset,
  } = useTicketListFilters({ role, identityKey, initialAssigneeId });
  const {
    list,
    data,
    filterCounts,
    assigneeOptions,
    totalItems,
    totalPages,
    firstItem,
    lastItem,
    isError,
  } = useTicketListResult({ userId, identityKey, page, requestFilters });

  const content = (
    <TicketListContent
      canCreate={customer && (currentUser.data?.businessWritesAllowed ?? false)}
      customer={customer}
      data={data}
      error={isError}
      filtered={hasActiveFilters}
      firstItem={firstItem}
      isFetching={list.isFetching}
      lastItem={lastItem}
      onPage={setPage}
      onRetry={() => void list.refetch()}
      page={page}
      totalItems={totalItems}
      totalPages={totalPages}
    />
  );

  return customer ? (
    <main className="mx-auto w-full min-w-0 max-w-[1080px] flex-1 px-6 pt-[30px] pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]">
      {!currentUser.data?.businessWritesAllowed ? (
        <div className={readonlyBannerClass} role="status">
          <strong>{t("readOnlyTitle")}</strong> {t("list.readOnlyMessage")}
        </div>
      ) : null}
      <div className="portal-head ticket-list-heading mb-5 flex flex-wrap items-end gap-3.5">
        <div>
          <h1 className={pageHeadingClass}>{tw("portalHeading")}</h1>
        </div>
        {currentUser.data?.businessWritesAllowed ? (
          <Link className={customerPrimaryLinkClass} href="/portal/tickets/new">
            {t("createTicket")}
          </Link>
        ) : null}
      </div>
      <div className="ticket-list-customer-toolbar mb-3.5 flex min-w-0 flex-wrap items-center justify-between gap-2 [&_.ticket-list-status-filters]:mb-0 [@media(max-width:620px)]:grid [@media(max-width:620px)]:grid-cols-1">
        <TicketStatusFilters
          counts={filterCounts}
          onSelect={(status) => updateFilters({ status })}
          selectedStatus={filters.status}
        />
        <TicketListControls
          customer
          filters={filters}
          isAdmin={false}
          assigneeOptions={assigneeOptions}
          onChange={updateFilters}
          onReset={clearFilters}
          canReset={canReset}
        />
      </div>
      {content}
    </main>
  ) : (
    <main className="mx-auto w-full min-w-0 max-w-[1480px] flex-1 px-7 pt-[26px] pb-14 max-[820px]:px-4 max-[820px]:pt-5 max-[820px]:pb-[44px]">
      <header className="ticket-list-page-head mb-[18px] flex flex-wrap items-end justify-between gap-3.5">
        <div>
          <h1 className={pageHeadingClass}>{tw("deskHeading")}</h1>
        </div>
      </header>
      <TicketListControls
        customer={false}
        filters={filters}
        isAdmin={role === "admin"}
        assigneeOptions={assigneeOptions}
        onChange={updateFilters}
        onReset={clearFilters}
        canReset={canReset}
      />
      <TicketStatusFilters
        counts={filterCounts}
        onSelect={(status) => updateFilters({ status })}
        selectedStatus={filters.status}
      />
      {content}
    </main>
  );
}

export function TicketListWorkspaceLoading() {
  const t = useTranslations("workspace");

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1480px] flex-1 px-7 pt-[26px] pb-14 max-[820px]:px-4 max-[820px]:pt-5 max-[820px]:pb-[44px]">
      <header className="ticket-list-page-head mb-[18px] flex flex-wrap items-end justify-between gap-3.5">
        <div>
          <h1 className={pageHeadingClass}>{t("deskHeading")}</h1>
        </div>
      </header>
      <TicketListContentLoading />
    </main>
  );
}
