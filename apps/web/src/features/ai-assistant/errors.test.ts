import { describe, expect, it } from "vitest";
import { ApiHttpError, ApiNetworkError } from "@/lib/api/http-client";
import { createProviderErrorCopy, mapProviderApiError } from "./errors";

const copy = {
  readOnly: "read-only",
  sessionExpired: "session-expired",
  forbidden: "forbidden",
  notFound: "not-found",
  defaultLockedTitle: "default-locked-title",
  defaultLockedBody: "default-locked-body",
  conflict: "conflict",
  unprocessable: "unprocessable",
  validation: "validation",
  network: "network",
  generic: "generic",
  fieldDisplayName: "field-display-name",
  fieldBaseUrl: "field-base-url",
  fieldModelId: "field-model-id",
  fieldApiKey: "field-api-key",
  fieldApiKeyForBaseUrlChange: "field-api-key-for-base-url-change",
};

describe("provider error copy", () => {
  it("builds the shared copy contract from the aiAssistant translator", () => {
    const keys: string[] = [];
    const copy = createProviderErrorCopy((key) => {
      keys.push(key);
      return key;
    });

    expect(copy).toEqual({
      readOnly: "errors.readOnly",
      sessionExpired: "errors.sessionExpired",
      forbidden: "errors.forbidden",
      notFound: "errors.notFound",
      defaultLockedTitle: "errors.defaultLockedTitle",
      defaultLockedBody: "errors.defaultLockedBody",
      conflict: "errors.conflict",
      unprocessable: "errors.unprocessable",
      validation: "errors.validation",
      network: "errors.network",
      generic: "errors.generic",
      fieldDisplayName: "validation.displayName",
      fieldBaseUrl: "validation.baseUrlHttps",
      fieldModelId: "validation.modelId",
      fieldApiKey: "validation.apiKey",
      fieldApiKeyForBaseUrlChange: "validation.apiKeyForBaseUrlChange",
    });
    expect(keys).toHaveLength(16);
  });
});

describe("provider API error mapping", () => {
  it("maps read-only mode without field errors", () => {
    const result = mapProviderApiError(
      new ApiHttpError(403, "READ_ONLY_MODE", "raw", undefined, "r1"),
      copy,
    );
    expect(result.alert.body).toBe("read-only");
    expect(result.fieldErrors).toBeUndefined();
  });

  it("maps a Base URL change without a replacement key to the key field", () => {
    const result = mapProviderApiError(
      new ApiHttpError(
        400,
        "API_KEY_REQUIRED_FOR_BASE_URL_CHANGE",
        "raw",
        undefined,
        "r1",
      ),
      copy,
    );
    expect(result.alert.body).toBe("validation");
    expect(result.fieldErrors).toEqual({
      apiKey: "field-api-key-for-base-url-change",
    });
  });

  it("maps the default edit lock and asks for a refetch", () => {
    const result = mapProviderApiError(
      new ApiHttpError(409, "CONFLICT", "raw", undefined, "r1"),
      copy,
    );
    expect(result.alert).toEqual({
      title: "default-locked-title",
      body: "default-locked-body",
    });
    expect(result.refetchList).toBe(true);
  });

  it("maps validation issue paths to localized field messages", () => {
    const result = mapProviderApiError(
      new ApiHttpError(
        400,
        "VALIDATION_ERROR",
        "raw",
        [
          {
            source: "json",
            path: ["baseUrl"],
            code: "custom",
            message: "raw base URL issue",
          },
          {
            source: "json",
            path: ["apiKey"],
            code: "custom",
            message: "raw key issue",
          },
        ],
        "r1",
      ),
      copy,
    );
    expect(result.fieldErrors).toEqual({
      baseUrl: "field-base-url",
      apiKey: "field-api-key",
    });
    expect(result.alert.body).toBe("validation");
  });

  it("maps a validation error without field paths to the Base URL field", () => {
    const result = mapProviderApiError(
      new ApiHttpError(400, "VALIDATION_ERROR", "raw", [], "r1"),
      copy,
    );
    expect(result.fieldErrors).toEqual({ baseUrl: "field-base-url" });
  });

  it("maps missing providers and transport failures", () => {
    expect(
      mapProviderApiError(
        new ApiHttpError(404, "NOT_FOUND", "raw", undefined, "r1"),
        copy,
      ).refetchList,
    ).toBe(true);
    expect(
      mapProviderApiError(new ApiNetworkError(new Error("offline")), copy).alert
        .body,
    ).toBe("network");
  });

  it("maps 401, 403, 422 and fallback responses", () => {
    expect(
      mapProviderApiError(
        new ApiHttpError(401, "UNAUTHORIZED", "raw", undefined, "r1"),
        copy,
      ).alert.body,
    ).toBe("session-expired");
    expect(
      mapProviderApiError(
        new ApiHttpError(403, "FORBIDDEN", "raw", undefined, "r1"),
        copy,
      ).alert.body,
    ).toBe("forbidden");
    expect(
      mapProviderApiError(
        new ApiHttpError(422, "UNPROCESSABLE_ENTITY", "raw", undefined, "r1"),
        copy,
      ).alert.body,
    ).toBe("unprocessable");
    expect(mapProviderApiError(new Error("boom"), copy).alert.body).toBe(
      "generic",
    );
  });
});
