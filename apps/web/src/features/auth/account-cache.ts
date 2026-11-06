import type { QueryClient } from "@tanstack/react-query";

export const currentUserQueryKey = ["current-user"] as const;

export function clearAccountScopedCache(queryClient: QueryClient): void {
  queryClient.clear();
}
