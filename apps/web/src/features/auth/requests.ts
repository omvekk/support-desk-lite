import { currentUserSuccessResponseSchema } from "@repo/contracts";
import { requestWithApiClient } from "@/lib/api/http-client";

export function fetchCurrentUser(baseUrl: string, signal?: AbortSignal) {
  return requestWithApiClient(
    baseUrl,
    (client) =>
      client.api.v1.me.$get(
        {},
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    currentUserSuccessResponseSchema,
  );
}
