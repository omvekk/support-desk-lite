"use client";

import type { UserRole } from "@repo/contracts";
import { useEffect, useRef, useState } from "react";
import {
  emptyTicketListFilters,
  type TicketListFilters,
} from "../../ticket-list-filters";
import { ticketListRequestFilters } from "./ticket-list-filter-projection";

const filterDebounceMs = 300;
const debouncedFilterKeys = [
  "search",
  "assigneeId",
  "category",
  "priority",
] as const;

/**
 * Owns the list interaction state: editing filters, the filters currently
 * requested from the API, and pagination. Status changes commit immediately;
 * the other filters share one 300 ms debounce so combined input produces one
 * request.
 */
export function useTicketListFilters({
  role,
  identityKey,
  initialAssigneeId = null,
}: {
  role: UserRole | undefined;
  identityKey: string | null;
  initialAssigneeId?: string | null;
}) {
  const createInitialFilters = () => ({
    ...emptyTicketListFilters(),
    assigneeId: initialAssigneeId,
  });
  const [filters, setFilters] =
    useState<TicketListFilters>(createInitialFilters);
  const [appliedFilters, setAppliedFilters] =
    useState<TicketListFilters>(createInitialFilters);
  const filterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [page, setPage] = useState(1);
  const previousIdentityKey = useRef<string | null>(null);
  const previousInitialAssigneeId = useRef(initialAssigneeId);

  useEffect(
    () => () => {
      if (filterTimer.current !== null) clearTimeout(filterTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (previousInitialAssigneeId.current !== initialAssigneeId) {
      previousInitialAssigneeId.current = initialAssigneeId;
      if (filterTimer.current !== null) clearTimeout(filterTimer.current);
      const nextFilters = {
        ...emptyTicketListFilters(),
        assigneeId: initialAssigneeId,
      };
      setFilters(nextFilters);
      setAppliedFilters(nextFilters);
      setPage(1);
    }
  }, [initialAssigneeId]);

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

  function updateFilters(update: Partial<TicketListFilters>) {
    const nextFilters = { ...filters, ...update };
    setFilters(nextFilters);
    if (filterTimer.current !== null) clearTimeout(filterTimer.current);
    if (debouncedFilterKeys.some((key) => key in update)) {
      filterTimer.current = setTimeout(() => {
        setAppliedFilters(nextFilters);
        setPage(1);
        filterTimer.current = null;
      }, filterDebounceMs);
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

  return {
    filters,
    appliedFilters,
    page,
    setPage,
    requestFilters: ticketListRequestFilters(role, appliedFilters),
    updateFilters,
    clearFilters,
    hasActiveFilters,
    canReset,
  };
}
