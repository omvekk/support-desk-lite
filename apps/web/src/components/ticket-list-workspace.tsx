"use client";

import type {
  TicketCategory,
  TicketList,
  TicketPriority,
  TicketStatus,
} from "@repo/contracts";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Inbox,
  RotateCw,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table } from "@/components/ui/table";
import { currentUserQueryOptions } from "@/lib/current-user-query";
import {
  emptyTicketListFilters,
  type TicketListFilters,
} from "@/lib/ticket-list-filters";
import { ticketListQueryOptions } from "@/lib/ticket-query";
import { ticketListPageSize } from "@/lib/ticket-query-key";
import "./ticket-list.css";

const statuses = [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
] as const satisfies readonly TicketStatus[];

const categories = [
  "account",
  "usage",
  "technical",
  "billing",
  "feature",
  "other",
] as const satisfies readonly TicketCategory[];

const priorities = [
  "low",
  "medium",
  "high",
] as const satisfies readonly TicketPriority[];

const pageSize = ticketListPageSize;

function formattedCount(value: number, locale: string) {
  return new Intl.NumberFormat(locale).format(value);
}

function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const t = useTranslations("tickets");
  return (
    <Badge className={`ticket-list-status ticket-list-status--${status}`}>
      <span aria-hidden="true" className="ticket-list-status__dot" />
      {t(`status.${status}`)}
    </Badge>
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
  counts?: {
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
      className="mb-[14px] flex min-w-0 flex-wrap gap-1.5 border-0 p-0"
    >
      <legend className="ticket-list-sr-only">{t("list.filterLabel")}</legend>
      <Button
        variant="outline"
        aria-pressed={selectedStatus === null}
        className="ticket-list-filter"
        onClick={() => onSelect(null)}
        type="button"
      >
        {t("list.allStatuses")}
        {counts ? <span>{formattedCount(counts.all, locale)}</span> : null}
      </Button>
      {statuses.map((status) => (
        <Button
          variant="outline"
          aria-pressed={selectedStatus === status}
          className="ticket-list-filter"
          key={status}
          onClick={() => onSelect(status)}
          type="button"
        >
          {t(`status.${status}`)}
          {counts ? (
            <span>{formattedCount(counts.byStatus[status], locale)}</span>
          ) : null}
        </Button>
      ))}
    </fieldset>
  );
}

function TicketListControls({
  customer,
  isAdmin,
  filters,
  assigneeOptions,
  onChange,
}: {
  customer: boolean;
  isAdmin: boolean;
  filters: TicketListFilters;
  assigneeOptions: Array<{ id: string; name: string }>;
  onChange: (update: Partial<TicketListFilters>) => void;
}) {
  const t = useTranslations("tickets");
  const selectedAssigneeIsMissing =
    filters.assigneeId !== null &&
    filters.assigneeId !== "unassigned" &&
    !assigneeOptions.some((assignee) => assignee.id === filters.assigneeId);
  const categorySelectItems = [
    { value: "all", label: t("list.allCategories") },
    ...categories.map((category) => ({
      value: category,
      label: t(`category.${category}`),
    })),
  ];
  const prioritySelectItems = [
    { value: "all", label: t("list.allPriorities") },
    ...priorities.map((priority) => ({
      value: priority,
      label: t(`priority.${priority}`),
    })),
  ];
  const assigneeSelectItems = [
    { value: "all", label: t("list.allAssignees") },
    { value: "unassigned", label: t("unassigned") },
    ...(selectedAssigneeIsMissing
      ? [
          {
            value: filters.assigneeId ?? "missing-assignee",
            label: filters.assigneeId ?? "",
          },
        ]
      : []),
    ...assigneeOptions.map((assignee) => ({
      value: assignee.id,
      label: assignee.name,
    })),
  ];

  return (
    <div className="mb-[10px] flex min-w-0 flex-wrap items-end gap-2 max-[620px]:grid max-[620px]:grid-cols-2">
      <div
        className={`grid min-w-[220px] flex-[1_1_260px] gap-1 max-[620px]:col-span-2 max-[620px]:min-w-0${customer ? " max-w-[420px] max-[620px]:max-w-none" : ""}`}
      >
        <label
          className="ticket-list-control__label"
          htmlFor="ticket-list-search"
        >
          {t("list.searchLabel")}
        </label>
        <div className="ticket-list-search">
          <Search aria-hidden="true" size={15} />
          <Input
            autoComplete="off"
            className="ticket-list-search__input"
            id="ticket-list-search"
            maxLength={200}
            onChange={(event) =>
              onChange({ search: event.currentTarget.value })
            }
            placeholder={t("list.searchPlaceholder")}
            type="search"
            value={filters.search}
          />
        </div>
      </div>
      {!customer ? (
        <>
          <div className="grid min-w-[145px] flex-[0_1_170px] gap-1 max-[620px]:min-w-0">
            <label
              className="ticket-list-control__label"
              htmlFor="ticket-list-category"
            >
              {t("list.categoryFilter")}
            </label>
            <Select
              items={categorySelectItems}
              value={filters.category ?? "all"}
              onValueChange={(value) =>
                onChange({
                  category: value === "all" ? null : (value as TicketCategory),
                })
              }
            >
              <SelectTrigger
                aria-label={t("list.categoryFilter")}
                className="ticket-list-select"
                id="ticket-list-category"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("list.allCategories")}</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {t(`category.${category}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid min-w-[145px] flex-[0_1_170px] gap-1 max-[620px]:min-w-0">
            <label
              className="ticket-list-control__label"
              htmlFor="ticket-list-priority"
            >
              {t("list.priorityFilter")}
            </label>
            <Select
              items={prioritySelectItems}
              value={filters.priority ?? "all"}
              onValueChange={(value) =>
                onChange({
                  priority: value === "all" ? null : (value as TicketPriority),
                })
              }
            >
              <SelectTrigger
                aria-label={t("list.priorityFilter")}
                className="ticket-list-select"
                id="ticket-list-priority"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("list.allPriorities")}</SelectItem>
                {priorities.map((priority) => (
                  <SelectItem key={priority} value={priority}>
                    {t(`priority.${priority}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isAdmin ? (
            <div className="grid min-w-[145px] flex-[0_1_170px] gap-1 max-[620px]:min-w-0">
              <label
                className="ticket-list-control__label"
                htmlFor="ticket-list-assignee"
              >
                {t("list.assigneeFilter")}
              </label>
              <Select
                items={assigneeSelectItems}
                value={filters.assigneeId ?? "all"}
                onValueChange={(value) =>
                  onChange({
                    assigneeId:
                      value === null || value === "all" ? null : String(value),
                  })
                }
              >
                <SelectTrigger
                  aria-label={t("list.assigneeFilter")}
                  className="ticket-list-select"
                  id="ticket-list-assignee"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("list.allAssignees")}</SelectItem>
                  <SelectItem value="unassigned">{t("unassigned")}</SelectItem>
                  {selectedAssigneeIsMissing ? (
                    <SelectItem
                      value={filters.assigneeId ?? "missing-assignee"}
                    >
                      {filters.assigneeId}
                    </SelectItem>
                  ) : null}
                  {assigneeOptions.map((assignee) => (
                    <SelectItem key={assignee.id} value={assignee.id}>
                      {assignee.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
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
        <Button
          variant="outline"
          className="ticket-list-secondary-button"
          onClick={onClear}
          type="button"
        >
          {t("list.clearFilter")}
        </Button>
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
  const role = currentUser.data?.role;
  const identityKey = userId && role ? `${userId}:${role}` : null;
  const previousIdentityKey = useRef<string | null>(null);
  const [filters, setFilters] = useState<TicketListFilters>(
    emptyTicketListFilters,
  );
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (!identityKey) return;
    if (
      previousIdentityKey.current !== null &&
      previousIdentityKey.current !== identityKey
    ) {
      setFilters(emptyTicketListFilters());
      setPage(1);
    }
    previousIdentityKey.current = identityKey;
  }, [identityKey]);

  const requestFilters =
    role === "customer"
      ? { ...filters, category: null, priority: null, assigneeId: null }
      : role === "agent"
        ? { ...filters, assigneeId: null }
        : filters;
  const list = useQuery(ticketListQueryOptions(userId, page, requestFilters));
  const data = list.data;
  const assigneeOptions =
    data?.viewerRole === "admin" ? data.assigneeOptions : [];
  const totalItems = data?.pagination.totalItems ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;
  const waitingCount = data?.counts.byStatus.waiting_customer ?? 0;
  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);
  const numberFormat = new Intl.NumberFormat(locale);

  function updateFilters(update: Partial<TicketListFilters>) {
    setFilters((previous) => ({ ...previous, ...update }));
    setPage(1);
  }

  function clearFilters() {
    setFilters(emptyTicketListFilters());
    setPage(1);
  }

  const hasActiveFilters =
    filters.status !== null ||
    filters.category !== null ||
    filters.priority !== null ||
    filters.assigneeId !== null ||
    filters.search.trim().length > 0;

  const customerSummary = t("list.customerSummary", {
    total: numberFormat.format(data?.counts.all ?? 0),
    waiting: numberFormat.format(waitingCount),
  });

  return customer ? (
    <main className="mx-auto w-full min-w-0 max-w-[1080px] flex-1 px-6 pt-[30px] pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]">
      {!currentUser.data?.businessWritesAllowed ? (
        <div className="ticket-list-readonly" role="status">
          <strong>{t("readOnlyTitle")}</strong> {t("list.readOnlyMessage")}
        </div>
      ) : null}
      <div className="portal-head ticket-list-heading">
        <div>
          <h1>{tw("portalHeading")}</h1>
          <p className="portal-sub">
            {list.isPending ? t("list.loadingSummary") : customerSummary}
          </p>
        </div>
        {currentUser.data?.businessWritesAllowed ? (
          <Link className="workspace-primary-link" href="/portal/tickets/new">
            {t("createTicket")}
          </Link>
        ) : null}
      </div>
      <TicketListControls
        customer
        filters={filters}
        isAdmin={false}
        assigneeOptions={assigneeOptions}
        onChange={updateFilters}
      />
      <TicketFilters
        counts={data?.counts}
        onSelect={(status) => updateFilters({ status })}
        selectedStatus={filters.status}
      />
      <ListContent
        customer
        error={list.isError || (list.isFetched && !data)}
        filtered={hasActiveFilters}
        isPending={list.isPending}
        isFetching={list.isFetching}
        onClear={clearFilters}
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
    <main className="mx-auto w-full min-w-0 max-w-[1480px] flex-1 px-7 pt-[26px] pb-14 max-[820px]:px-4 max-[820px]:pt-5 max-[820px]:pb-[44px]">
      <header className="ticket-list-page-head">
        <h1>{tw("deskHeading")}</h1>
      </header>
      <TicketListControls
        customer={false}
        filters={filters}
        isAdmin={role === "admin"}
        assigneeOptions={assigneeOptions}
        onChange={updateFilters}
      />
      <TicketFilters
        counts={data?.counts}
        onSelect={(status) => updateFilters({ status })}
        selectedStatus={filters.status}
      />
      <ListContent
        customer={false}
        error={list.isError || (list.isFetched && !data)}
        filtered={hasActiveFilters}
        isPending={list.isPending}
        isFetching={list.isFetching}
        onClear={clearFilters}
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
  isFetching,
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
  isFetching: boolean;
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
      <Card className="ticket-list-table-wrap flex! gap-0! p-0!">
        <Table className="ticket-list-table">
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
        </Table>
        <ListFooter
          firstItem={firstItem}
          lastItem={lastItem}
          locale={locale}
          totalItems={totalItems}
        />
      </Card>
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
      <Button
        variant="outline"
        aria-label={t("list.previousPage")}
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        type="button"
      >
        <ChevronLeft aria-hidden="true" size={15} />
      </Button>
      <span>
        {t("list.pageSummary", {
          page: formattedCount(page, locale),
          total: formattedCount(totalPages, locale),
        })}
      </span>
      <Button
        variant="outline"
        aria-label={t("list.nextPage")}
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        type="button"
      >
        <ChevronRight aria-hidden="true" size={15} />
      </Button>
    </nav>
  );
}
