import { describe, expect, it } from "vitest";
import { clientEnvSchema, parseConfig, serverEnvSchema } from "./schema";

describe("Web environment contract", () => {
  it("accepts separate internal and public addresses", () => {
    expect(
      parseConfig(serverEnvSchema, { API_INTERNAL_URL: "http://api:4000" })
        .API_INTERNAL_URL,
    ).toBe("http://api:4000");
    expect(
      parseConfig(clientEnvSchema, {
        NEXT_PUBLIC_API_URL: "https://api.example.com",
      }).NEXT_PUBLIC_API_URL,
    ).toBe("https://api.example.com");
  });
  it("requires both contracts independently", () => {
    expect(() => parseConfig(serverEnvSchema, {})).toThrow("API_INTERNAL_URL");
    expect(() => parseConfig(clientEnvSchema, {})).toThrow(
      "NEXT_PUBLIC_API_URL",
    );
  });
  it.each([
    "",
    "ftp://host",
    "http://host/path",
    "https://secret:password@host",
    "http://host?q=secret",
    "http://host/#secret",
  ])("rejects invalid URL safely: %s", (value) => {
    expect(() =>
      parseConfig(serverEnvSchema, { API_INTERNAL_URL: value }),
    ).toThrow("API_INTERNAL_URL");
    expect(() =>
      parseConfig(clientEnvSchema, { NEXT_PUBLIC_API_URL: value }),
    ).toThrow("NEXT_PUBLIC_API_URL");
    try {
      parseConfig(serverEnvSchema, { API_INTERNAL_URL: value });
    } catch (error) {
      expect(String(error)).not.toContain("password");
    }
  });
});
