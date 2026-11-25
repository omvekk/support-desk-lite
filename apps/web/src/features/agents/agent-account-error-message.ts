import { ApiHttpError, ApiNetworkError } from "@/lib/api/http-client";

export type AgentManagementErrorMessageKey =
  | "errors.sessionExpired"
  | "errors.forbidden"
  | "errors.agentNotFound"
  | "errors.network"
  | "errors.updateGeneric"
  | "errors.passwordResetGeneric"
  | "errors.emailInUse"
  | "errors.sessionRevocationFailed"
  | "errors.disableForbidden"
  | "errors.disableNetwork"
  | "errors.disableGeneric"
  | "errors.enableForbidden"
  | "errors.enableNetwork"
  | "errors.enableGeneric";

export type AgentManagementActionErrorCopy = {
  fallback: AgentManagementErrorMessageKey;
  forbidden?: AgentManagementErrorMessageKey;
  network?: AgentManagementErrorMessageKey;
  conflict?: AgentManagementErrorMessageKey;
  sessionRevocationFailed?: AgentManagementErrorMessageKey;
};

export function agentAccountActionErrorMessageKey(
  error: unknown,
  copy: AgentManagementActionErrorCopy,
): AgentManagementErrorMessageKey {
  if (error instanceof ApiHttpError) {
    switch (error.status) {
      case 401:
        return "errors.sessionExpired";
      case 403:
        return copy.forbidden ?? "errors.forbidden";
      case 404:
        return "errors.agentNotFound";
      case 409:
        return copy.conflict ?? copy.fallback;
      case 503:
        return copy.sessionRevocationFailed ?? copy.fallback;
    }
  }

  if (error instanceof ApiNetworkError) {
    return copy.network ?? "errors.network";
  }

  return copy.fallback;
}
