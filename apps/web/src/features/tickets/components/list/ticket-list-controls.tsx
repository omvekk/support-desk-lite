"use client";

import type { TicketCategory, TicketPriority } from "@repo/contracts";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TicketListFilters } from "../../ticket-list-filters";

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

/**
 * Layout hooks stay on the markup for the existing browser journeys; the
 * visual treatment now lives in these explicit strings, replacing the deleted
 * `ticket-list.css`. The 620px rules are inclusive `max-width` media queries to
 * match the previous stylesheet exactly (Tailwind `max-[620px]` is exclusive).
 */
const controlsClass = (customer: boolean) =>
  customer
    ? "ticket-list-controls ticket-list-controls--customer flex min-w-0 max-w-[420px] flex-[1_1_300px] flex-wrap items-end justify-end gap-2 [@media(max-width:620px)]:grid [@media(max-width:620px)]:w-full [@media(max-width:620px)]:max-w-none [@media(max-width:620px)]:grid-cols-2"
    : "ticket-list-controls mb-2.5 flex min-w-0 flex-wrap items-end gap-2 [@media(max-width:620px)]:grid [@media(max-width:620px)]:grid-cols-2";

const controlClass =
  "ticket-list-control grid min-w-[145px] flex-[0_1_170px] gap-1 [@media(max-width:620px)]:min-w-0";

const controlLabelClass =
  "ticket-list-control__label text-[11.5px] leading-[1.3] text-muted-foreground";

const searchControlClass = (customer: boolean) =>
  customer
    ? "ticket-list-control ticket-list-control--search grid min-w-[260px] max-w-[420px] flex-[1_1_340px] gap-1 [@media(max-width:620px)]:col-span-full [@media(max-width:620px)]:min-w-0 [@media(max-width:620px)]:max-w-none"
    : "ticket-list-control ticket-list-control--search grid min-w-[260px] max-w-[400px] flex-[1_1_340px] gap-1 [@media(max-width:620px)]:col-span-full [@media(max-width:620px)]:min-w-0 [@media(max-width:620px)]:max-w-none";

const searchInputClass = (customer: boolean) =>
  `ticket-list-search__input w-full rounded-[7px] border border-input bg-card py-0 pr-2.5 pl-8 text-[13px]! text-secondary-foreground focus:border-primary focus:shadow-[0_0_0_3px_rgba(13,107,92,0.11)] focus:outline-none! focus-visible:ring-0 ${
    customer ? "h-8 min-h-8" : "min-h-[38px]"
  }`;

const resetClass = (customer: boolean) =>
  `ticket-list-reset cursor-pointer bg-clip-border rounded-[7px] border-input bg-card text-secondary-foreground ${
    customer ? "min-h-8" : "min-h-[38px]"
  }`;

export function TicketListControls({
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
    <div className={controlsClass(customer)}>
      {!customer && isAdmin ? (
        <div className={controlClass}>
          <label className={controlLabelClass} htmlFor="ticket-list-assignee">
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
              className="w-full"
              id="ticket-list-assignee"
              variant="field"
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
        <div className={controlClass}>
          <label className={controlLabelClass} htmlFor="ticket-list-category">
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
              className="w-full"
              id="ticket-list-category"
              variant="field"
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
        <div className={controlClass}>
          <label className={controlLabelClass} htmlFor="ticket-list-priority">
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
              className="w-full"
              id="ticket-list-priority"
              variant="field"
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
      <div className={searchControlClass(customer)}>
        <label
          className={customer ? "sr-only" : controlLabelClass}
          htmlFor="ticket-list-search"
        >
          {t("list.searchLabel")}
        </label>
        <div className="ticket-list-search-actions flex min-w-0 items-center gap-2">
          <div className="ticket-list-search relative flex min-w-0 flex-1 items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-[10px] text-muted-foreground"
              size={15}
            />
            <Input
              autoComplete="off"
              className={searchInputClass(customer)}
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
            className={resetClass(customer)}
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
