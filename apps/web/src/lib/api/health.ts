import type { ApiApp } from "@repo/api/rpc";
import { apiHealthSuccessResponseSchema } from "@repo/contracts";
import { hc } from "hono/client";
import { requestApi, requestWithApiClient } from "./http-client";

export function fetchApiHealth(baseUrl: string) {
  return requestWithApiClient(
    baseUrl,
    (client) =>
      client.api.v1.health.$get({ query: {} }, { init: { cache: "no-store" } }),
    apiHealthSuccessResponseSchema,
  );
}

// Deliberately invalid input demonstrates the API's runtime validation boundary.
export function fetchInvalidApiHealth(baseUrl: string) {
  const client = hc<ApiApp>(baseUrl);
  const url = client.api.v1.health.$url({ query: {} });
  url.searchParams.set("verbose", "invalid");
  return requestApi(() => fetch(url), apiHealthSuccessResponseSchema);
}
