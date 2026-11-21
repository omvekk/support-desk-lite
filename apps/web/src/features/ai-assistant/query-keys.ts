export const providerConfigurationListQueryKey = [
  "provider-configurations",
] as const;

export const embeddingRebuildSummaryQueryKey = [
  "provider-configurations",
  "embedding-rebuild",
] as const;

export function providerConfigurationListQueryKeyFor(accountId: string) {
  return [...providerConfigurationListQueryKey, accountId] as const;
}

export function embeddingRebuildSummaryQueryKeyFor(accountId: string) {
  return [...embeddingRebuildSummaryQueryKey, accountId] as const;
}
