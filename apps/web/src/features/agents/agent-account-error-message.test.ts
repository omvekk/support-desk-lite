import { describe, expect, it } from "vitest";
import { ApiHttpError, ApiNetworkError } from "@/lib/api/http-client";
import { agentAccountActionErrorMessageKey } from "./agent-account-error-message";

describe("agent account action error messages", () => {
  it("uses shared HTTP and network copy unless the action overrides it", () => {
    const copy = {
      fallback: "errors.updateGeneric",
    } as const;

    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(401, "UNAUTHORIZED", "raw", undefined, "r1"),
        copy,
      ),
    ).toBe("errors.sessionExpired");
    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(403, "FORBIDDEN", "raw", undefined, "r2"),
        copy,
      ),
    ).toBe("errors.forbidden");
    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(404, "NOT_FOUND", "raw", undefined, "r3"),
        copy,
      ),
    ).toBe("errors.agentNotFound");
    expect(
      agentAccountActionErrorMessageKey(
        new ApiNetworkError(new Error("offline")),
        copy,
      ),
    ).toBe("errors.network");
  });

  it("allows an operation to provide its own forbidden and network copy", () => {
    const copy = {
      fallback: "errors.disableGeneric",
      forbidden: "errors.disableForbidden",
      network: "errors.disableNetwork",
    } as const;

    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(401, "UNAUTHORIZED", "raw", undefined, "r1"),
        copy,
      ),
    ).toBe("errors.sessionExpired");
    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(403, "FORBIDDEN", "raw", undefined, "r2"),
        copy,
      ),
    ).toBe("errors.disableForbidden");
    expect(
      agentAccountActionErrorMessageKey(
        new ApiNetworkError(new Error("offline")),
        copy,
      ),
    ).toBe("errors.disableNetwork");
  });

  it("keeps the operation-specific network and fallback copy", () => {
    const copy = {
      fallback: "errors.enableGeneric",
      forbidden: "errors.enableForbidden",
      network: "errors.enableNetwork",
    } as const;

    expect(
      agentAccountActionErrorMessageKey(
        new ApiNetworkError(new Error("offline")),
        copy,
      ),
    ).toBe("errors.enableNetwork");
    expect(agentAccountActionErrorMessageKey(new Error("unknown"), copy)).toBe(
      "errors.enableGeneric",
    );
    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(500, "INTERNAL_SERVER_ERROR", "raw", undefined, "r4"),
        copy,
      ),
    ).toBe("errors.enableGeneric");
  });

  it("preserves the profile conflict and session-revocation feedback", () => {
    const copy = {
      fallback: "errors.updateGeneric",
      conflict: "errors.emailInUse",
      sessionRevocationFailed: "errors.sessionRevocationFailed",
    } as const;

    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(409, "CONFLICT", "raw", undefined, "r5"),
        copy,
      ),
    ).toBe("errors.emailInUse");
    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(
          503,
          "SESSION_REVOCATION_FAILED",
          "raw",
          undefined,
          "r6",
        ),
        copy,
      ),
    ).toBe("errors.sessionRevocationFailed");
  });

  it("falls back to the password-reset message for other API failures", () => {
    expect(
      agentAccountActionErrorMessageKey(
        new ApiHttpError(500, "INTERNAL_SERVER_ERROR", "raw", undefined, "r7"),
        { fallback: "errors.passwordResetGeneric" },
      ),
    ).toBe("errors.passwordResetGeneric");
  });
});
