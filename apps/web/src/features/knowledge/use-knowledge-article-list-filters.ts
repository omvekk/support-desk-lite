"use client";

import { useEffect, useRef, useState } from "react";
import {
  emptyKnowledgeArticleListFilters,
  type KnowledgeArticleListFilters,
} from "./knowledge-article-list-filters";
import { knowledgeArticleFiltersActive } from "./knowledge-article-list-request";

const filterDebounceMs = 300;

export function useKnowledgeArticleListFilters(identityKey: string | null) {
  const [filters, setFilters] = useState<KnowledgeArticleListFilters>(
    emptyKnowledgeArticleListFilters,
  );
  const [appliedFilters, setAppliedFilters] =
    useState<KnowledgeArticleListFilters>(emptyKnowledgeArticleListFilters);
  const filterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [page, setPage] = useState(1);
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
      setFilters(emptyKnowledgeArticleListFilters());
      setAppliedFilters(emptyKnowledgeArticleListFilters());
      setPage(1);
    }
    previousIdentityKey.current = identityKey;
  }, [identityKey]);

  function updateFilters(update: Partial<KnowledgeArticleListFilters>) {
    const nextFilters = { ...filters, ...update };
    setFilters(nextFilters);
    if (filterTimer.current !== null) clearTimeout(filterTimer.current);
    if ("search" in update) {
      filterTimer.current = setTimeout(() => {
        setAppliedFilters(nextFilters);
        setPage(1);
        filterTimer.current = null;
      }, filterDebounceMs);
    } else {
      filterTimer.current = null;
      setAppliedFilters(nextFilters);
      setPage(1);
    }
  }

  function clearFilters() {
    if (filterTimer.current !== null) {
      clearTimeout(filterTimer.current);
      filterTimer.current = null;
    }
    setAppliedFilters(emptyKnowledgeArticleListFilters());
    setFilters(emptyKnowledgeArticleListFilters());
    setPage(1);
  }

  const hasActiveFilters = knowledgeArticleFiltersActive(filters);

  const canReset =
    hasActiveFilters ||
    page !== 1 ||
    JSON.stringify(appliedFilters) !==
      JSON.stringify(emptyKnowledgeArticleListFilters());

  return {
    filters,
    appliedFilters,
    page,
    setPage,
    updateFilters,
    clearFilters,
    hasActiveFilters,
    canReset,
  };
}
