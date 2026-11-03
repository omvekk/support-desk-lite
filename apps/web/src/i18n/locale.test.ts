import { describe, expect, it } from "vitest";
import { resolveLocale } from "./locale";

describe("resolveLocale", () => {
  it("uses a supported saved browser preference before Accept-Language", () => {
    expect(resolveLocale("zh-CN", "en-US,en;q=0.9")).toBe("zh-CN");
  });

  it("maps the best supported Chinese preference to Simplified Chinese", () => {
    expect(resolveLocale(undefined, "fr-CA,zh-TW;q=0.8,en;q=0.7")).toBe(
      "zh-CN",
    );
  });

  it("defaults to English when no supported preference is present", () => {
    expect(resolveLocale(undefined, "fr-CA,ja;q=0.9")).toBe("en");
  });
});
