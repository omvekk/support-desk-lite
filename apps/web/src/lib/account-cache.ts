import type { QueryClient } from "@tanstack/react-query";

export const currentUserQueryKey = ["current-user"] as const;

export async function clearAccountScopedCache(
  queryClient: QueryClient,
): Promise<void> {
  await queryClient.cancelQueries();
  queryClient.clear();
}
