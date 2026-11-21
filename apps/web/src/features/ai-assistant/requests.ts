import type {
  EmbeddingRebuildSummary,
  ProviderConfiguration,
  ProviderConfigurationActivation,
  ProviderConfigurationCreateRequest,
  ProviderConfigurationList,
  ProviderConfigurationUpdateRequest,
} from "@repo/contracts";
import {
  embeddingRebuildSummarySuccessResponseSchema,
  providerConfigurationActivationSuccessResponseSchema,
  providerConfigurationListSuccessResponseSchema,
  providerConfigurationSuccessResponseSchema,
} from "@repo/contracts";
import { requestWithApiClient } from "@/lib/api/http-client";

export function fetchProviderConfigurations(
  baseUrl: string,
  signal?: AbortSignal,
) {
  return requestWithApiClient<ProviderConfigurationList>(
    baseUrl,
    (client) =>
      client.api.v1.providers.$get(
        {},
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    providerConfigurationListSuccessResponseSchema,
  );
}

export function createProviderConfiguration(
  baseUrl: string,
  body: ProviderConfigurationCreateRequest,
) {
  return requestWithApiClient<ProviderConfiguration>(
    baseUrl,
    (client) =>
      client.api.v1.providers.$post(
        { json: body },
        { init: { credentials: "include" } },
      ),
    providerConfigurationSuccessResponseSchema,
  );
}

export function updateProviderConfiguration(
  baseUrl: string,
  providerConfigurationId: string,
  body: ProviderConfigurationUpdateRequest,
) {
  return requestWithApiClient<ProviderConfiguration>(
    baseUrl,
    (client) =>
      client.api.v1.providers[":providerConfigurationId"].$patch(
        { param: { providerConfigurationId }, json: body },
        { init: { credentials: "include" } },
      ),
    providerConfigurationSuccessResponseSchema,
  );
}

export function activateProviderConfiguration(
  baseUrl: string,
  providerConfigurationId: string,
) {
  return requestWithApiClient<ProviderConfigurationActivation>(
    baseUrl,
    (client) =>
      client.api.v1.providers[":providerConfigurationId"].default.$post(
        { param: { providerConfigurationId } },
        { init: { credentials: "include" } },
      ),
    providerConfigurationActivationSuccessResponseSchema,
  );
}

export function fetchEmbeddingRebuildSummary(
  baseUrl: string,
  signal?: AbortSignal,
) {
  return requestWithApiClient<EmbeddingRebuildSummary>(
    baseUrl,
    (client) =>
      client.api.v1.providers["embedding-rebuild"].$get(
        {},
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    embeddingRebuildSummarySuccessResponseSchema,
  );
}
