import { describe, expect, it } from "vitest";
import en from "./messages/en.json";
import zh from "./messages/zh-CN.json";

type MessageTree = { [key: string]: string | MessageTree };

function flattenKeys(tree: MessageTree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [path] : flattenKeys(value, path);
  });
}

function messageAt(tree: MessageTree, path: string): string {
  return path.split(".").reduce<MessageTree | string>((current, part) => {
    if (typeof current === "string") {
      throw new Error(`Unexpected message segment ${part} in ${path}`);
    }
    const next = current[part];
    if (next === undefined) throw new Error(`Missing message ${path}`);
    return next;
  }, tree) as string;
}

function placeholders(value: string): string[] {
  // Capture the argument name in both simple `{name}` and ICU
  // plural/select forms such as `{count, plural, ...}`.
  return [...value.matchAll(/\{(\w+)(?=[,}])/g)]
    .map((match) => match[1] ?? "")
    .sort();
}

describe("i18n message parity", () => {
  it("keeps the English and Simplified Chinese key sets aligned", () => {
    expect(new Set(flattenKeys(zh))).toEqual(new Set(flattenKeys(en)));
  });

  it("keeps ICU placeholders aligned for AI assistant messages", () => {
    for (const key of flattenKeys(en).filter((key) =>
      /^(aiAssistant|aiAnalysisSettings|aiVectorSettings)\./.test(key),
    )) {
      expect(placeholders(messageAt(zh, key)), key).toEqual(
        placeholders(messageAt(en, key)),
      );
    }
  });
});
