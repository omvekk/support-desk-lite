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
          className={
            customer ? "ticket-list-sr-only" : "ticket-list-control__label"
          }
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
