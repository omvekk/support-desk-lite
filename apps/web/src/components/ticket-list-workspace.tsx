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
import { LocalDate } from "@/components/local-date";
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
import "./ticket-select.css";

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

type TicketCountSnapshot = {
  identityKey: string;
  filterScopeKey: string;
  counts: TicketList["counts"];
};

type TicketListSnapshot = {
  identityKey: string;
  filterScopeKey: string;
  data: TicketList;
};

function ticketCountFilterScopeKey(filters: TicketListFilters) {
  return JSON.stringify({
    category: filters.category,
    priority: filters.priority,
    assigneeId: filters.assigneeId,
    search: filters.search,
  });
}

function ticketListFilterScopeKey(page: number, filters: TicketListFilters) {
  return JSON.stringify({
    page,
    category: filters.category,
    priority: filters.priority,
    assigneeId: filters.assigneeId,
    search: filters.search,
  });
}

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

function ActivityTime({
  date,
  format,
}: {
  date: string;
  format: "shortDate" | "relative";
}) {
  const locale = useLocale();
  return <LocalDate date={date} format={format} locale={locale} />;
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
      className="ticket-list-status-filters mb-[14px] flex min-w-0 flex-wrap gap-1.5 border-0 p-0"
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
  onReset,
  canReset,
}: {
  customer: boolean;
  isAdmin: boolean;
  filters: TicketListFilters;
  assigneeOptions: Array<{ id: string; name: string }>;
  onChange: (update: Partial<TicketListFilters>) => void;
  onReset: () => void;
  canReset: boolean;
}) {
  const t = useTranslations("tickets");
  const selectedAssigneeIsMissing =
    filters.assigneeId !== null &&
    filters.assigneeId !== "unassigned" &&
    !assigneeOptions.some((assignee) => assignee.id === filters.assigneeId);
  const assigneeSelectItems = [
    { value: "all", label: t("list.allAssignees") },
    { value: "unassigned", label: t("unassigned") },
    ...(selectedAssigneeIsMissing && filters.assigneeId
      ? [{ value: filters.assigneeId, label: filters.assigneeId }]
      : []),
    ...assigneeOptions.map((assignee) => ({
      value: assignee.id,
      label: assignee.name,
    })),
  ];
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
  return (
    <div
      className={`ticket-list-controls${customer ? " ticket-list-controls--customer" : ""}`}
    >
      {!customer && isAdmin ? (
        <div className="ticket-list-control">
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
              onChange({ assigneeId: value === "all" ? null : value })
            }
          >
            <SelectTrigger
              aria-label={t("list.assigneeFilter")}
              className="ticket-status-select w-full"
              id="ticket-list-assignee"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false}>
              {assigneeSelectItems.map((assignee) => (
                <SelectItem key={assignee.value} value={assignee.value}>
                  {assignee.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      {!customer ? (
        <div className="ticket-list-control">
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
              className="ticket-status-select w-full"
              id="ticket-list-category"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false}>
              <SelectItem value="all">{t("list.allCategories")}</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>
                  {t(`category.${category}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      {!customer ? (
        <div className="ticket-list-control">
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
              className="ticket-status-select w-full"
              id="ticket-list-priority"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false}>
              <SelectItem value="all">{t("list.allPriorities")}</SelectItem>
              {priorities.map((priority) => (
                <SelectItem key={priority} value={priority}>
                  {t(`priority.${priority}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
      <div className="ticket-list-control ticket-list-control--search">
        <label
          className="ticket-list-control__label"
          htmlFor="ticket-list-search"
        >
          {t("list.searchLabel")}
        </label>
        <div className="ticket-list-search-actions">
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
          <Button
            className="ticket-list-reset"
            disabled={!canReset}
            onClick={onReset}
            type="button"
            variant="outline"
          >
            {t("list.reset")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function TicketListEmpty({
  filtered,
  canCreate,
  customer,
}: {
  filtered: boolean;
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
      {!filtered && canCreate && customer ? (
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
  const [appliedFilters, setAppliedFilters] = useState<TicketListFilters>(
    emptyTicketListFilters,
  );
  const filterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (filterTimer.current !== null) clearTimeout(filterTimer.current);
    },
    [],
  );
  const [page, setPage] = useState(1);
  const [countSnapshot, setCountSnapshot] =
    useState<TicketCountSnapshot | null>(null);
  const [listSnapshot, setListSnapshot] = useState<TicketListSnapshot | null>(
    null,
  );
  useEffect(() => {
    if (!identityKey) return;
    if (
      previousIdentityKey.current !== null &&
      previousIdentityKey.current !== identityKey
    ) {
      if (filterTimer.current !== null) clearTimeout(filterTimer.current);
      setFilters(emptyTicketListFilters());
      setAppliedFilters(emptyTicketListFilters());
      setPage(1);
    }
    previousIdentityKey.current = identityKey;
  }, [identityKey]);

  const requestFilters =
    role === "customer"
      ? { ...appliedFilters, category: null, priority: null, assigneeId: null }
      : role === "agent"
        ? { ...appliedFilters, assigneeId: null }
        : appliedFilters;
  const countFilterScopeKey = ticketCountFilterScopeKey(requestFilters);
  const listFilterScopeKey = ticketListFilterScopeKey(page, requestFilters);
  const list = useQuery(ticketListQueryOptions(userId, page, requestFilters));
  const data =
    list.data ??
    (listSnapshot?.identityKey === identityKey &&
    listSnapshot.filterScopeKey === listFilterScopeKey
      ? listSnapshot.data
      : undefined);
  // The API counts each status independently of the selected status filter.
  const filterCounts =
    data?.counts ??
    (countSnapshot?.identityKey === identityKey &&
    countSnapshot.filterScopeKey === countFilterScopeKey
      ? countSnapshot.counts
      : undefined);
  const assigneeData =
    data ??
    (listSnapshot?.identityKey === identityKey ? listSnapshot.data : undefined);
  const assigneeOptions =
    assigneeData?.viewerRole === "admin" ? assigneeData.assigneeOptions : [];
  const totalItems = data?.pagination.totalItems ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;
  const waitingCount = filterCounts?.byStatus.waiting_customer ?? 0;
  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);
  const numberFormat = new Intl.NumberFormat(locale);

  useEffect(() => {
    if (!identityKey || !data) return;
    setCountSnapshot({
      identityKey,
      filterScopeKey: countFilterScopeKey,
      counts: data.counts,
    });
  }, [countFilterScopeKey, data, identityKey]);

  useEffect(() => {
    if (!identityKey || !list.data) return;
    setListSnapshot({
      identityKey,
      filterScopeKey: listFilterScopeKey,
      data: list.data,
    });
  }, [identityKey, list.data, listFilterScopeKey]);

  function updateFilters(update: Partial<TicketListFilters>) {
    const nextFilters = { ...filters, ...update };
    setFilters(nextFilters);
    if (filterTimer.current !== null) clearTimeout(filterTimer.current);
    if (
      "search" in update ||
      "assigneeId" in update ||
      "category" in update ||
      "priority" in update
    ) {
      filterTimer.current = setTimeout(() => {
        setAppliedFilters(nextFilters);
        setPage(1);
        filterTimer.current = null;
      }, 300);
    } else {
      setAppliedFilters(nextFilters);
      setPage(1);
    }
  }

  function clearFilters() {
    if (filterTimer.current !== null) {
      clearTimeout(filterTimer.current);
      filterTimer.current = null;
    }
    setAppliedFilters(emptyTicketListFilters());
    setFilters(emptyTicketListFilters());
    setPage(1);
  }

  const hasActiveFilters =
    filters.status !== null ||
    filters.category !== null ||
    filters.priority !== null ||
    filters.assigneeId !== null ||
    filters.search.trim().length > 0;

  const canReset =
    hasActiveFilters ||
    page !== 1 ||
    JSON.stringify(appliedFilters) !== JSON.stringify(emptyTicketListFilters());

  const customerSummary = t("list.customerSummary", {
    total: numberFormat.format(filterCounts?.all ?? 0),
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
      <div className="ticket-list-customer-toolbar">
        <TicketFilters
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
      <ListContent
        customer
        error={list.isError || (list.isFetched && !data)}
        filtered={hasActiveFilters}
        isFetching={list.isFetching}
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
        <div>
          <h1>{tw("deskHeading")}</h1>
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
      <TicketFilters
        counts={filterCounts}
        onSelect={(status) => updateFilters({ status })}
        selectedStatus={filters.status}
      />
      <ListContent
        customer={false}
        error={list.isError || (list.isFetched && !data)}
        filtered={hasActiveFilters}
        isFetching={list.isFetching}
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
  isFetching,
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
  isFetching: boolean;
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

  return customer ? (
    <>
      <section
        aria-label={t("list.customerTicketsLabel")}
        aria-busy={isFetching}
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
                    {item.status === "waiting_customer" ? (
                      <span className="ticket-list-needs-reply">
                        {t("list.needsReply")}
                      </span>
                    ) : (
                      <span>{t(`list.customerActivity.${item.status}`)}</span>
                    )}
                    <span aria-hidden="true" className="ticket-list-separator">
                      ·
                    </span>
                    <span>
                      {t("list.assigneeMeta", {
                        name: item.assigneeName ?? t("unassigned"),
                      })}
                    </span>
                  </div>
                </div>
                <div className="ticket-list-portal-row__right">
                  <TicketStatusBadge status={item.status} />
                  <span className="ticket-list-activity">
                    <ActivityTime date={item.updatedAt} format="shortDate" />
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
      <Card
        aria-busy={isFetching}
        className="ticket-list-table-wrap flex! gap-0! p-0!"
      >
        <Table className="ticket-list-table">
          <caption className="ticket-list-sr-only">
            {t("list.staffTicketsLabel")}
          </caption>
          <colgroup>
            <col className="ticket-list-col-id" />
            <col />
            <col className="ticket-list-col-person" />
            <col className="ticket-list-col-category" />
            <col className="ticket-list-col-priority" />
            <col className="ticket-list-col-status" />
            <col className="ticket-list-col-person" />
            <col className="ticket-list-col-updated" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">{t("list.ticketColumn")}</th>
              <th scope="col">{t("list.subjectColumn")}</th>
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
                        title={item.subject}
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
                      <ActivityTime date={item.updatedAt} format="relative" />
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
