import { describe, expect, it } from "vitest";
import { workspaceDestinationForRole } from "./workspace-destination.js";

describe("workspace destination", () => {
  it("opens the customer portal for customers", () => {
    expect(workspaceDestinationForRole("customer")).toBe("/portal/tickets");
  });

  it.each(["agent", "admin"] as const)(
    "opens the support overview for %s users",
    (role) => {
      expect(workspaceDestinationForRole(role)).toBe("/desk/overview");
    },
  );
});
