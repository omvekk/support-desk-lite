import { describe, expect, it } from "vitest";
import { starterFormSchema } from "./schemas";

describe("Web-local schemas", () => {
  it("validates starter form values", () => {
    expect(starterFormSchema.parse({ displayName: "Ada" })).toEqual({
      displayName: "Ada",
    });
    expect(starterFormSchema.safeParse({ displayName: "" }).success).toBe(
      false,
    );
  });
});
