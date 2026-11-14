import { describe, expect, it } from "vitest";
import {
  ApiHttpError,
  ApiNetworkError,
  ApiResponseError,
} from "@/lib/api/http-client";
import {
  isProtectedDetailReadError,
  isTransientDetailReadError,
} from "./ticket-detail-errors";

describe("ticket detail read errors", () => {
  it("treats 401/403/404 from ApiHttpError as protected", () => {
    expect(
      isProtectedDetailReadError(
        new ApiHttpError(401, "UNAUTHORIZED", "expired", undefined, "r1"),
      ),
    ).toBe(true);
    expect(
      isProtectedDetailReadError(
        new ApiHttpError(403, "FORBIDDEN", "denied", undefined, "r2"),
      ),
    ).toBe(true);
    expect(
      isProtectedDetailReadError(
        new ApiHttpError(404, "NOT_FOUND", "missing", undefined, "r3"),
      ),
    ).toBe(true);
  });

  it("treats non-JSON 401/403/404 ApiResponseError as protected", () => {
    expect(
      isProtectedDetailReadError(
        new ApiResponseError(401, "API returned invalid JSON", null),
      ),
    ).toBe(true);
    expect(
      isProtectedDetailReadError(
        new ApiResponseError(404, "API returned invalid error response", "r4"),
      ),
    ).toBe(true);
  });

  it("keeps 5xx and network errors transient when detail was loaded", () => {
    expect(
      isTransientDetailReadError(
        new ApiHttpError(503, "INTERNAL_SERVER_ERROR", "down", undefined, "r5"),
        true,
      ),
    ).toBe(true);
    expect(
      isTransientDetailReadError(
        new ApiNetworkError(new Error("offline")),
        true,
      ),
    ).toBe(true);
  });

  it("does not treat protected failures as transient", () => {
    expect(
      isTransientDetailReadError(
        new ApiResponseError(403, "API returned invalid JSON", null),
        true,
      ),
    ).toBe(false);
    expect(
      isTransientDetailReadError(
        new ApiHttpError(401, "UNAUTHORIZED", "expired", undefined, "r6"),
        true,
      ),
    ).toBe(false);
  });
});
