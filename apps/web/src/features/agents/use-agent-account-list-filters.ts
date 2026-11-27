"use client";

import { useEffect, useRef, useState } from "react";
import {
  type AgentAccountListFilters,
  emptyAgentAccountListFilters,
} from "./agent-account-list-request";

const filterDebounceMs = 300;

export function useAgentAccountListFilters(identityKey: string | null) {
  const [filters, setFilters] = useState(emptyAgentAccountListFilters);
  const [appliedFilters, setAppliedFilters] = useState(
    emptyAgentAccountListFilters,
  );
  const filterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousIdentityKey = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (filterTimer.current !== null) clearTimeout(filterTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!identityKey) return;
    if (
      previousIdentityKey.current !== null &&
      previousIdentityKey.current !== identityKey
    ) {
      if (filterTimer.current !== null) clearTimeout(filterTimer.current);
      setFilters(emptyAgentAccountListFilters);
      setAppliedFilters(emptyAgentAccountListFilters);
    }
    previousIdentityKey.current = identityKey;
  }, [identityKey]);

  function updateFilters(update: Partial<AgentAccountListFilters>) {
    const nextFilters = { ...filters, ...update };
    setFilters(nextFilters);
    if (filterTimer.current !== null) clearTimeout(filterTimer.current);
    if ("search" in update) {
      filterTimer.current = setTimeout(() => {
        setAppliedFilters(nextFilters);
        filterTimer.current = null;
      }, filterDebounceMs);
    } else {
      filterTimer.current = null;
      setAppliedFilters(nextFilters);
    }
  }

  function clearFilters() {
    if (filterTimer.current !== null) {
      clearTimeout(filterTimer.current);
      filterTimer.current = null;
    }
    setFilters(emptyAgentAccountListFilters);
    setAppliedFilters(emptyAgentAccountListFilters);
  }

  return {
    filters,
    appliedFilters,
    updateFilters,
    clearFilters,
    canReset: filters.status !== "all" || filters.search.trim().length > 0,
  };
}
