import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  clearAccountScopedCache,
  currentUserQueryKey,
} from "./account-cache.js";

describe("account-scoped query cache", () => {
  it("clears the former account cache and ignores its late query result", async () => {
    const queryClient = new QueryClient();
    let resolveCurrentUser: ((value: { id: string }) => void) | undefined;
    const lateRequest = queryClient
      .fetchQuery({
        queryKey: currentUserQueryKey,
        queryFn: () =>
          new Promise<{ id: string }>((resolve) => {
            resolveCurrentUser = resolve;
          }),
      })
      .catch(() => undefined);

    await clearAccountScopedCache(queryClient);
    resolveCurrentUser?.({ id: "former-account" });
    await lateRequest;

    expect(queryClient.getQueryData(currentUserQueryKey)).toBeUndefined();
    queryClient.clear();
  });
});
