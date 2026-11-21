import { providerBaseUrlSchema } from "@repo/contracts";
import { describe, expect, it } from "vitest";
import {
  providerBaseUrlError,
  providerFormErrorKeys,
  providerFormSchema,
} from "./schemas";

const validValues = {
  displayName: "OpenDesign Chat",
  baseUrl: "https://api.example.com/v1",
  modelId: "qwen-plus",
  apiKey: "sk-test-secret",
  keyMode: "replace" as const,
  requestDimensions: false,
};

describe("provider Base URL validation", () => {
  it("accepts a public HTTPS URL with a path", () => {
    expect(providerBaseUrlError("https://api.example.com/v1")).toBeNull();
  });

  it.each([
    ["http://api.example.com/v1", providerFormErrorKeys.baseUrlHttps],
    [
      "https://user:secret@api.example.com/v1",
      providerFormErrorKeys.baseUrlHttps,
    ],
    ["https://api.example.com/v1?token=x", providerFormErrorKeys.baseUrlHttps],
    ["not-a-url", providerFormErrorKeys.baseUrlHttps],
    ["https://localhost/v1", providerFormErrorKeys.baseUrlPublic],
    ["https://api.internal/v1", providerFormErrorKeys.baseUrlPublic],
    ["https://10.0.0.5/v1", providerFormErrorKeys.baseUrlPublic],
    ["https://172.20.0.1/v1", providerFormErrorKeys.baseUrlPublic],
    ["https://192.168.1.2/v1", providerFormErrorKeys.baseUrlPublic],
    ["https://169.254.169.254/latest", providerFormErrorKeys.baseUrlPublic],
    ["https://[::1]/v1", providerFormErrorKeys.baseUrlPublic],
  ])("rejects %s", (value, message) => {
    expect(providerBaseUrlError(value)).toBe(message);
  });
});

describe("provider form schema", () => {
  it("accepts a replace-key submission", () => {
    expect(providerFormSchema.safeParse(validValues).success).toBe(true);
  });

  it("requires a key when adding or replacing", () => {
    const result = providerFormSchema.safeParse({
      ...validValues,
      apiKey: "  ",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.path).toEqual(["apiKey"]);
    expect(result.error.issues[0]?.message).toBe(
      providerFormErrorKeys.apiKeyRequired,
    );
  });

  it("allows an existing key to be kept", () => {
    expect(
      providerFormSchema.safeParse({
        ...validValues,
        apiKey: "",
        keyMode: "keep",
      }).success,
    ).toBe(true);
  });

  it("requires a replacement key when keeping the key and changing the Base URL", () => {
    const editValues = {
      ...validValues,
      apiKey: "",
      keyMode: "keep" as const,
      originalBaseUrl: "https://api.example.com/v1",
    };

    expect(providerFormSchema.safeParse(editValues).success).toBe(true);
    expect(
      providerFormSchema.safeParse({
        ...editValues,
        baseUrl: "https://api.example.com/v1/",
      }).success,
    ).toBe(true);

    const result = providerFormSchema.safeParse({
      ...editValues,
      baseUrl: "https://other.example.com/v1",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.path).toEqual(["apiKey"]);
    expect(result.error.issues[0]?.message).toBe(
      providerFormErrorKeys.apiKeyRequiredForBaseUrlChange,
    );
  });

  it("accepts a display name at the shared contract limit and rejects one over it", () => {
    expect(
      providerFormSchema.safeParse({
        ...validValues,
        displayName: "a".repeat(80),
      }).success,
    ).toBe(true);
    const result = providerFormSchema.safeParse({
      ...validValues,
      displayName: "a".repeat(81),
    });
    expect(result.success).toBe(false);
  });

  it("matches the shared Base URL shape decision", () => {
    const urls = [
      "https://api.example.com/v1",
      "https://api.example.com/v1/",
      "http://api.example.com/v1",
      "https://user:secret@api.example.com/v1",
      "https://api.example.com/v1?token=x",
      "https://api.example.com/v1#fragment",
      "not-a-url",
      `https://api.example.com/${"a".repeat(2048)}`,
      "",
    ];
    for (const url of urls) {
      const shared = providerBaseUrlSchema.safeParse(url).success;
      const web = providerBaseUrlError(url) === null;
      expect(web, url).toBe(shared);
    }
  });
});
