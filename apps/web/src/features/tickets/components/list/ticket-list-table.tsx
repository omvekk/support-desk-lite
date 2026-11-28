"use client";

import type { TicketList } from "@repo/contracts";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ActivityTime,
  Person,
  PriorityLabel,
  TicketStatusBadge,
} from "./ticket-list-primitives";

/**
 * The list surface keeps the shadcn Card/Table structure. The card defaults
 * (ring, 12px radius, card padding) never reached the rendered page because the
 * deleted stylesheet overrode them, so they are now merged away explicitly.
 * Column widths and the English (`:lang(en)`) proportions are the current
 * production baseline, not prototype values.
 */
const tableCardClass =
  "ticket-list-table-wrap flex flex-col gap-0 overflow-x-auto overflow-y-hidden rounded-[14px] border border-border bg-card p-0 ring-0 shadow-3 aria-busy:pointer-events-none aria-busy:opacity-[0.72]";

const tableClass =
  "ticket-list-table w-full min-w-[946px] table-fixed border-collapse text-sm [:lang(en)_&]:min-w-[1093px] [&>tbody>tr:last-child>td]:border-b-0";

const headCellClass =
  "h-auto border-b border-border bg-surface-raised px-[14px] py-2.5 text-left text-[11.5px] font-semibold tracking-[0.06em] whitespace-nowrap text-muted-foreground uppercase";

const bodyCellClass =
  "h-[68px] border-b border-line-soft px-[14px] py-3 align-middle whitespace-normal text-[13.5px] text-secondary-foreground";

const activityCellClass =
  "ticket-list-activity h-[68px] border-b border-line-soft px-[14px] py-3 align-middle text-[12.5px] whitespace-nowrap text-muted-foreground";

const rowClass =
  "transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-surface-hover";

const tableSubjectClass =
  "ticket-list-subject block overflow-hidden text-ellipsis whitespace-nowrap text-[14.5px] font-medium leading-[1.45] text-foreground no-underline hover:text-accent-foreground hover:underline hover:underline-offset-[3px]";

export function TicketListTable({
  data,
  isFetching,
  children,
}: {
  data: TicketList;
  isFetching: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("tickets");
  return (
    <Card aria-busy={isFetching} className={tableCardClass}>
      <Table className={tableClass}>
        <TableCaption className="sr-only">
          {t("list.staffTicketsLabel")}
        </TableCaption>
        <colgroup>
          <col className="w-[8.38%]" />
          <col />
          <col className="w-[10.44%] [:lang(en)_&]:w-[8.92%]" />
          <col className="w-[9.86%] [:lang(en)_&]:w-[12.48%]" />
          <col className="w-[6.84%] [:lang(en)_&]:w-[8.23%]" />
          <col className="w-[12.50%] [:lang(en)_&]:w-[14.57%]" />
          <col className="w-[10.44%] [:lang(en)_&]:w-[8.92%]" />
          <col className="w-[9.84%] [:lang(en)_&]:w-[11.42%]" />
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={headCellClass} scope="col">
              {t("list.ticketColumn")}
            </TableHead>
            <TableHead className={headCellClass} scope="col">
              {t("list.subjectColumn")}
            </TableHead>
            <TableHead className={headCellClass} scope="col">
              {t("customerLabel")}
            </TableHead>
            <TableHead className={headCellClass} scope="col">
              {t("categoryLabel")}
            </TableHead>
            <TableHead className={headCellClass} scope="col">
              {t("priorityLabel")}
            </TableHead>
            <TableHead className={headCellClass} scope="col">
              {t("statusLabel")}
            </TableHead>
            <TableHead className={headCellClass} scope="col">
              {t("assigneeLabel")}
            </TableHead>
            <TableHead className={headCellClass} scope="col">
              {t("list.updatedLabel")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.viewerRole !== "customer"
            ? data.items.map((item) => (
                <TableRow className={rowClass} key={item.id}>
                  <TableCell className={bodyCellClass}>
                    <Link
                      className="ticket-list-number shrink-0 font-mono text-xs whitespace-nowrap text-muted-foreground no-underline hover:text-accent-foreground hover:underline hover:underline-offset-[3px]"
                      href={`/desk/tickets/${item.id}`}
                    >
                      {item.number}
                    </Link>
                  </TableCell>
                  <TableCell className={bodyCellClass}>
                    <Link
                      className={tableSubjectClass}
                      title={item.subject}
                      href={`/desk/tickets/${item.id}`}
                    >
                      {item.subject}
                    </Link>
                  </TableCell>
                  <TableCell className={bodyCellClass}>
                    <Person kind="customer" name={item.customerName} />
                  </TableCell>
                  <TableCell className={bodyCellClass}>
                    <span className="ticket-list-category text-[13px] [overflow-wrap:anywhere]">
                      {t(`category.${item.category}`)}
                    </span>
                  </TableCell>
                  <TableCell className={bodyCellClass}>
                    <PriorityLabel priority={item.priority} />
                  </TableCell>
                  <TableCell className={bodyCellClass}>
                    <TicketStatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className={bodyCellClass}>
                    <Person kind="agent" name={item.assigneeName} />
                  </TableCell>
                  <TableCell className={activityCellClass}>
                    <ActivityTime date={item.updatedAt} format="relative" />
                  </TableCell>
                </TableRow>
              ))
            : null}
        </TableBody>
      </Table>
      {children}
    </Card>
  );
}
