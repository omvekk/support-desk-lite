import type { SupportOverview } from "@repo/contracts";
import { supportOverviewSuccessResponseSchema } from "@repo/contracts";
import { requestWithApiClient } from "@/lib/api/http-client";

export function fetchSupportOverview(baseUrl: string, signal?: AbortSignal) {
  return requestWithApiClient<SupportOverview>(
    baseUrl,
    (client) =>
      client.api.v1.overview.$get(
        {},
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    supportOverviewSuccessResponseSchema,
  );
}
