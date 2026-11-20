import { describe, expect, it } from "vitest";
import {
  embeddingRebuildSummaryQueryKeyFor,
  providerConfigurationListQueryKeyFor,
} from "./query-keys";

describe("AI assistant query keys", () => {
  it("scopes provider lists to the signed-in account", () => {
    expect(providerConfigurationListQueryKeyFor("user-a")).toEqual([
      "provider-configurations",
      "user-a",
    ]);
    expect(providerConfigurationListQueryKeyFor("user-b")).not.toEqual(
      providerConfigurationListQueryKeyFor("user-a"),
    );
  });

  it("scopes rebuild summaries separately from provider lists", () => {
    expect(embeddingRebuildSummaryQueryKeyFor("user-a")).toEqual([
      "provider-configurations",
      "embedding-rebuild",
      "user-a",
    ]);
    expect(embeddingRebuildSummaryQueryKeyFor("user-a")).not.toEqual(
      providerConfigurationListQueryKeyFor("user-a"),
    );
  });
});
