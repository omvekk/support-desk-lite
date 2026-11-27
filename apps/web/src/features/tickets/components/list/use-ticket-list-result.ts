"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ticketListQueryOptions } from "../../queries";
import { ticketListPageSize } from "../../query-keys";
import type { TicketListFilters } from "../../ticket-list-filters";
import {
  type TicketCountSnapshot,
  type TicketListSnapshot,
  ticketCountFilterScopeKey,
  ticketListFilterScopeKey,
} from "./ticket-list-snapshot-keys";

/**
 * Owns the list read and the scoped snapshots that keep the last result and
 * counts visible while the next query loads or fails. Snapshot fallbacks are
 * deliberately scoped:
 * - results require the same identity and page/filter scope;
 * - counts ignore page and status;
 * - assignee options ignore the filter scope entirely.
 */
export function useTicketListResult({
  userId,
  identityKey,
  page,
  requestFilters,
}: {
  userId: string;
  identityKey: string | null;
  page: number;
  requestFilters: TicketListFilters;
}) {
  const [countSnapshot, setCountSnapshot] =
    useState<TicketCountSnapshot | null>(null);
  const [listSnapshot, setListSnapshot] = useState<TicketListSnapshot | null>(
    null,
  );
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
  const firstItem = totalItems === 0 ? 0 : (page - 1) * ticketListPageSize + 1;
  const lastItem = Math.min(page * ticketListPageSize, totalItems);

  useEffect(() => {
    if (!identityKey || !data || list.isPlaceholderData) return;
    setCountSnapshot({
      identityKey,
      filterScopeKey: countFilterScopeKey,
      counts: data.counts,
    });
  }, [countFilterScopeKey, data, identityKey, list.isPlaceholderData]);

  useEffect(() => {
    if (!identityKey || !list.data || list.isPlaceholderData) return;
    setListSnapshot({
      identityKey,
      filterScopeKey: listFilterScopeKey,
      data: list.data,
    });
  }, [identityKey, list.data, list.isPlaceholderData, listFilterScopeKey]);

  return {
    list,
    data,
    filterCounts,
    assigneeOptions,
    totalItems,
    totalPages,
    firstItem,
    lastItem,
    isError: list.isError || (list.isFetched && !data),
  };
}
