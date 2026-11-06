"use client";

import type { TicketList } from "@repo/contracts";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import {
  ActivityTime,
  Person,
  PriorityLabel,
  TicketStatusBadge,
} from "./ticket-list-primitives";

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
      {children}
    </Card>
  );
}
