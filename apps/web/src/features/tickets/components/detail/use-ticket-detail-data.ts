"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { currentUserQueryOptions } from "@/features/auth/queries";
import {
  ticketAssignableAgentsQueryOptions,
  ticketDetailQueryOptions,
  ticketMessagesQueryOptions,
} from "../../queries";
import { mergeTicketTimeline } from "./ticket-timeline-merge";

/**
 * Owns the detail read graph: identity, detail/assignable-agent/message
 * queries, the merged conversation timeline, and the manual refresh action.
 */
export function useTicketDetailData({ ticketId }: { ticketId: string }) {
  const currentUser = useQuery(currentUserQueryOptions());
  const userId = currentUser.data?.id ?? "";
  const writesAllowed = currentUser.data?.businessWritesAllowed ?? false;

  const detailQuery = useQuery(ticketDetailQueryOptions(userId, ticketId));
  const detail = detailQuery.data;
  const assignableAgentsQuery = useQuery(
    ticketAssignableAgentsQueryOptions(
      userId,
      ticketId,
      Boolean(
        detail?.viewerRole === "admin" &&
          detail.ticket.status !== "closed" &&
          writesAllowed,
      ),
    ),
  );
  const messagesQuery = useInfiniteQuery(
    ticketMessagesQueryOptions(userId, ticketId),
  );
  const messages = useMemo(
    () => messagesQuery.data?.pages.flatMap((page) => page.messages) ?? [],
    [messagesQuery.data],
  );
  const timeline = useMemo(
    () => mergeTicketTimeline(detail, messages),
    [detail, messages],
  );

  const refresh = useCallback(async () => {
    await Promise.all([detailQuery.refetch(), messagesQuery.refetch()]);
  }, [detailQuery, messagesQuery]);

  return {
    userId,
    writesAllowed,
    currentUser,
    detailQuery,
    detail,
    messagesQuery,
    messages,
    timeline,
    assignableAgentsQuery,
    refresh,
  };
}
