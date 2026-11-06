import type { CurrentUser } from "@repo/contracts";

export function workspaceDestinationForRole(role: CurrentUser["role"]): string {
  return role === "customer" ? "/portal/tickets" : "/desk/overview";
}
