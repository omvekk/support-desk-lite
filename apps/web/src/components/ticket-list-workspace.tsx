"use client";

import type { TicketList, TicketStatus } from "@repo/contracts";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Inbox, RotateCw } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { currentUserQueryOptions } from "@/lib/current-user-query";
import { ticketListQueryOptions } from "@/lib/ticket-query";
import "./ticket-list.css";

const statuses = [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
] as const satisfies readonly TicketStatus[];

const pageSize = 10;

function formattedCount(value: number, locale: string) {
  return new Intl.NumberFormat(locale).format(value);
}

function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("tickets");
  return (
    <span className={`ticket-list-status ticket-list-status--${status}`}>
      <span aria-hidden="true" className="ticket-list-status__dot" />
      {t(`status.${status}`)}
    </span>
  );
}

function useActivityLabel(date: string) {
  const locale = useLocale();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return mounted
    ? new Intl.DateTimeFormat(locale, {
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        month: "short",
      }).format(new Date(date))
    : date.slice(0, 10);
}

function ActivityTime({ date }: { date: string }) {
  const label = useActivityLabel(date);

  return (
    <time dateTime={date} title={new Date(date).toISOString()}>
      {label}
    </time>
  );
}

function CreatedMeta({ date }: { date: string }) {
  const t = useTranslations("tickets");
  const label = useActivityLabel(date);
  return <span>{t("list.createdMeta", { date: label })}</span>;
}

function Person({
  name,
  kind,
}: {
  name: string | null;
  kind: "customer" | "agent";
}) {
  const t = useTranslations("tickets");
  if (!name) {
    return (
      <span className="ticket-list-person">
        <span className="ticket-list-person__empty">{t("unassigned")}</span>
      </span>
    );
  }

  return (
    <span className="ticket-list-person">
      <span
        aria-hidden="true"
        className={`ticket-list-avatar ticket-list-avatar--${kind}`}
      >
        {[...name][0] ?? "?"}
      </span>
      <span>{name}</span>
    </span>
  );
}

function TicketFilters({
  counts,
  selectedStatus,
  onSelect,
}: {
  counts: {
    all: number;
    byStatus: Record<TicketStatus, number>;
  };
  selectedStatus: TicketStatus | null;
  onSelect: (status: TicketStatus | null) => void;
}) {
  const t = useTranslations("tickets");
  const locale = useLocale();
  return (
    <fieldset
      aria-label={t("list.filterLabel")}
      className="ticket-list-filters"
    >
      <legend className="ticket-list-sr-only">{t("list.filterLabel")}</legend>
      <button
        aria-pressed={selectedStatus === null}
        className="ticket-list-filter"
        onClick={() => onSelect(null)}
        type="button"
      >
        {t("list.allStatuses")}
        <span>{formattedCount(counts.all, locale)}</span>
      </button>
      {statuses.map((status) => (
        <button
          aria-pressed={selectedStatus === status}
          className="ticket-list-filter"
          key={status}
          onClick={() => onSelect(status)}
          type="button"
        >
          {t(`status.${status}`)}
          <span>{formattedCount(counts.byStatus[status], locale)}</span>
        </button>
      ))}
    </fieldset>
  );
}

function TicketListEmpty({
  filtered,
  onClear,
  canCreate,
  customer,
}: {
  filtered: boolean;
  onClear: () => void;
  canCreate: boolean;
  customer: boolean;
}) {
  const t = useTranslations("tickets");
  return (
    <section className="ticket-list-empty" aria-live="polite">
      <span aria-hidden="true" className="ticket-list-empty__icon">
        <Inbox size={19} />
      </span>
      <h2>{filtered ? t("list.noMatches") : t("list.emptyHeading")}</h2>
      <p>
        {filtered ? t("list.noMatchesDescription") : t("list.emptyDescription")}
      </p>
      {filtered ? (
        <button
          className="ticket-list-secondary-button"
          onClick={onClear}
          type="button"
        >
          {t("list.clearFilter")}
        </button>
      ) : canCreate && customer ? (
        <Link
          className="ticket-list-secondary-button"
          href="/portal/tickets/new"
        >
          {t("createTicket")}
        </Link>
      ) : null}
    </section>
  );
}

export function TicketListWorkspace({ customer }: { customer: boolean }) {
  const t = useTranslations("tickets");
  const tw = useTranslations("workspace");
  const locale = useLocale();
  const currentUser = useQuery(currentUserQueryOptions());
  const userId = currentUser.data?.id ?? "";
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus | null>(
    null,
  );
  const [page, setPage] = useState(1);
  const list = useQuery(ticketListQueryOptions(userId, page, selectedStatus));
  const data = list.data;
  const totalItems = data?.pagination.totalItems ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;
  const waitingCount = data?.counts.byStatus.waiting_customer ?? 0;
  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);
  const numberFormat = new Intl.NumberFormat(locale);

  function selectStatus(status: TicketStatus | null) {
    setSelectedStatus(status);
    setPage(1);
  }

  const headerSummary = customer
    ? t("list.customerSummary", {
        total: numberFormat.format(data?.counts.all ?? 0),
        waiting: numberFormat.format(waitingCount),
      })
    : t("list.staffSummary", {
        total: numberFormat.format(data?.counts.all ?? 0),
      });

  return customer ? (
    <main className="portal-main ticket-list-main ticket-list-main--customer">
      {!currentUser.data?.businessWritesAllowed ? (
        <div className="ticket-list-readonly" role="status">
          <strong>{t("readOnlyTitle")}</strong> {t("list.readOnlyMessage")}
        </div>
      ) : null}
      <div className="portal-head ticket-list-heading">
        <div>
          <h1>{tw("portalHeading")}</h1>
          <p className="portal-sub">
            {list.isPending ? t("list.loadingSummary") : headerSummary}
          </p>
        </div>
        {currentUser.data?.businessWritesAllowed ? (
          <Link className="workspace-primary-link" href="/portal/tickets/new">
            {t("createTicket")}
          </Link>
        ) : null}
      </div>
      {data ? (
        <TicketFilters
          counts={data.counts}
          onSelect={selectStatus}
          selectedStatus={selectedStatus}
        />
      ) : null}
      <ListContent
        customer
        error={list.isError}
        filtered={selectedStatus !== null}
        isPending={list.isPending}
        onClear={() => selectStatus(null)}
        onRetry={() => void list.refetch()}
        canCreate={currentUser.data?.businessWritesAllowed ?? false}
        data={data}
        page={page}
        totalItems={totalItems}
        totalPages={totalPages}
        firstItem={firstItem}
        lastItem={lastItem}
        setPage={setPage}
      />
    </main>
  ) : (
    <main className="ticket-list-main ticket-list-main--staff">
      <header className="ticket-list-page-head">
        <h1>{tw("deskHeading")}</h1>
        <p>{list.isPending ? t("list.loadingSummary") : headerSummary}</p>
      </header>
      {data ? (
        <TicketFilters
          counts={data.counts}
          onSelect={selectStatus}
          selectedStatus={selectedStatus}
        />
      ) : null}
      <ListContent
        customer={false}
        error={list.isError}
        filtered={selectedStatus !== null}
        isPending={list.isPending}
        onClear={() => selectStatus(null)}
        onRetry={() => void list.refetch()}
        canCreate={false}
        data={data}
        page={page}
        totalItems={totalItems}
        totalPages={totalPages}
        firstItem={firstItem}
        lastItem={lastItem}
        setPage={setPage}
      />
    </main>
  );
}

function ListContent({
  customer,
  error,
  filtered,
  isPending,
  onClear,
  onRetry,
  canCreate,
  data,
  page,
  totalItems,
  totalPages,
  firstItem,
  lastItem,
  setPage,
}: {
  customer: boolean;
  error: boolean;
  filtered: boolean;
  isPending: boolean;
  onClear: () => void;
  onRetry: () => void;
  canCreate: boolean;
  data: TicketList | undefined;
  page: number;
  totalItems: number;
  totalPages: number;
  firstItem: number;
  lastItem: number;
  setPage: (page: number) => void;
}) {
  const t = useTranslations("tickets");
  const locale = useLocale();

  if (error) {
    return (
      <section className="ticket-list-state" role="alert">
        <p>{t("list.loadError")}</p>
        <button
          className="ticket-list-secondary-button"
          onClick={onRetry}
          type="button"
        >
          <RotateCw aria-hidden="true" size={14} />
          {t("list.retry")}
        </button>
      </section>
    );
  }

  if (isPending || !data) {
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
        onClear={onClear}
      />
    );
  }

  return customer ? (
    <>
      <section
        aria-label={t("list.customerTicketsLabel")}
        className="ticket-list-portal-card"
      >
        {data.viewerRole === "customer"
          ? data.items.map((item) => (
              <Link
                className="ticket-list-portal-row"
                href={`/portal/tickets/${item.id}`}
                key={item.id}
              >
                <div className="ticket-list-portal-row__main">
                  <div className="ticket-list-portal-row__title">
                    <span className="ticket-list-number">{item.number}</span>
                    <span className="ticket-list-subject">{item.subject}</span>
                  </div>
                  <div className="ticket-list-portal-row__meta">
                    <span>
                      {t("list.assigneeMeta", {
                        name: item.assigneeName ?? t("unassigned"),
                      })}
                    </span>
                    <span aria-hidden="true" className="ticket-list-separator">
                      ·
                    </span>
                    <CreatedMeta date={item.createdAt} />
                  </div>
                </div>
                <div className="ticket-list-portal-row__right">
                  <TicketStatusBadge status={item.status} />
                  <span className="ticket-list-activity">
                    <ActivityTime date={item.updatedAt} />
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="ticket-list-chevron"
                    size={16}
                  />
                </div>
              </Link>
            ))
          : null}
        <ListFooter
          firstItem={firstItem}
          lastItem={lastItem}
          locale={locale}
          totalItems={totalItems}
        />
      </section>
      <Pagination page={page} totalPages={totalPages} onPage={setPage} />
    </>
  ) : (
    <>
      <div className="ticket-list-table-wrap">
        <table className="ticket-list-table">
          <caption className="ticket-list-sr-only">
            {t("list.staffTicketsLabel")}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t("ticketNumber")}</th>
              <th scope="col">{t("subjectLabel")}</th>
              <th scope="col">{t("customerLabel")}</th>
              <th scope="col">{t("categoryLabel")}</th>
              <th scope="col">{t("priorityLabel")}</th>
              <th scope="col">{t("statusLabel")}</th>
              <th scope="col">{t("assigneeLabel")}</th>
              <th scope="col">{t("list.updatedLabel")}</th>
            </tr>
          </thead>
          <tbody>
            {data.viewerRole !== "customer"
              ? data.items.map((item) => (
                  <tr key={item.id}>
                    <td className="ticket-list-cell-id">
                      <Link
                        className="ticket-list-number"
                        href={`/desk/tickets/${item.id}`}
                      >
                        {item.number}
                      </Link>
                    </td>
                    <td className="ticket-list-cell-subject">
                      <Link
                        className="ticket-list-subject"
                        href={`/desk/tickets/${item.id}`}
                      >
                        {item.subject}
                      </Link>
                    </td>
                    <td>
                      <Person kind="customer" name={item.customerName} />
                    </td>
                    <td>
                      <span className="ticket-list-category">
                        {t(`category.${item.category}`)}
                      </span>
                    </td>
                    <td>
                      <PriorityLabel priority={item.priority} />
                    </td>
                    <td>
                      <TicketStatusBadge status={item.status} />
                    </td>
                    <td>
                      <Person kind="agent" name={item.assigneeName} />
                    </td>
                    <td className="ticket-list-activity">
                      <ActivityTime date={item.updatedAt} />
                    </td>
                  </tr>
                ))
              : null}
          </tbody>
        </table>
        <ListFooter
          firstItem={firstItem}
          lastItem={lastItem}
          locale={locale}
          totalItems={totalItems}
        />
      </div>
      <Pagination page={page} totalPages={totalPages} onPage={setPage} />
    </>
  );
}

function PriorityLabel({ priority }: { priority: "low" | "medium" | "high" }) {
  const t = useTranslations("tickets");
  return (
    <span className={`ticket-list-priority ticket-list-priority--${priority}`}>
      <span aria-hidden="true" className="ticket-list-priority__bars">
        <i />
        <i />
        <i />
      </span>
      {t(`priority.${priority}`)}
    </span>
  );
}

function ListFooter({
  firstItem,
  lastItem,
  locale,
  totalItems,
}: {
  firstItem: number;
  lastItem: number;
  locale: string;
  totalItems: number;
}) {
  const t = useTranslations("tickets");
  return (
    <div className="ticket-list-footer">
      {t("list.rangeSummary", {
        first: formattedCount(firstItem, locale),
        last: formattedCount(lastItem, locale),
        total: formattedCount(totalItems, locale),
      })}
      <span className="ticket-list-footer__spacer" />
      <span>{t("list.sortedByActivity")}</span>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("tickets");
  const locale = useLocale();
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={t("list.paginationLabel")}
      className="ticket-list-pagination"
    >
      <button
        aria-label={t("list.previousPage")}
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        type="button"
      >
        <ChevronLeft aria-hidden="true" size={15} />
      </button>
      <span>
        {t("list.pageSummary", {
          page: formattedCount(page, locale),
          total: formattedCount(totalPages, locale),
        })}
      </span>
      <button
        aria-label={t("list.nextPage")}
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        type="button"
      >
        <ChevronRight aria-hidden="true" size={15} />
      </button>
    </nav>
  );
}
