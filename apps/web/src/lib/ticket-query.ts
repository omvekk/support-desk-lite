import { queryOptions } from "@tanstack/react-query";
import { clientEnv } from "@/config/env.client";
import { fetchTicketDetail } from "@/lib/api-client";

export function ticketDetailQueryKey(userId: string, ticketId: string) {
  return ["tickets", userId, "detail", ticketId] as const;
}

export function ticketDetailQueryOptions(userId: string, ticketId: string) {
  return queryOptions({
    queryKey: ticketDetailQueryKey(userId, ticketId),
    queryFn: ({ signal }) =>
      fetchTicketDetail(clientEnv.NEXT_PUBLIC_API_URL, ticketId, signal),
    enabled: Boolean(userId && ticketId),
    retry: false,
  });
}
