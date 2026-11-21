import {
  providerBaseUrlSchema,
  providerDisplayNameMaxLength,
  providerModelIdMaxLength,
} from "@repo/contracts";
import { z } from "zod";

export const providerFormErrorKeys = {
  apiKeyRequired: "apiKeyRequired",
  apiKeyRequiredForBaseUrlChange: "apiKeyRequiredForBaseUrlChange",
  baseUrlHttps: "baseUrlHttps",
  baseUrlPublic: "baseUrlPublic",
  baseUrlRequired: "baseUrlRequired",
  displayNameRequired: "displayNameRequired",
  modelIdRequired: "modelIdRequired",
} as const;

export type ProviderFormErrorKey =
  (typeof providerFormErrorKeys)[keyof typeof providerFormErrorKeys];

const nonPublicHostSuffixes = [".localhost", ".local", ".internal"];

function isNonPublicHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  if (
    normalized === "localhost" ||
    normalized === "0.0.0.0" ||
    nonPublicHostSuffixes.some((suffix) => normalized.endsWith(suffix))
  ) {
    return true;
  }

  const ipv4 = normalized.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const octets = ipv4.slice(1).map(Number);
    if (octets.some((octet) => octet > 255)) return true;
    const [first, second] = octets as [number, number, number, number];
    return (
      first === 0 ||
      first === 10 ||
      first === 127 ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      first >= 224
    );
  }

  if (normalized.startsWith("[")) {
    const address = normalized.slice(1, -1);
    return (
      address === "::" ||
      address === "::1" ||
      address.startsWith("fc") ||
      address.startsWith("fd") ||
      address.startsWith("fe8") ||
      address.startsWith("fe9") ||
      address.startsWith("fea") ||
      address.startsWith("feb") ||
      address.startsWith("ff")
    );
  }

  return false;
}

/**
 * Web-side mirror of the publicly routable HTTPS boundary. The API remains
 * authoritative: it revalidates the submitted URL and the runtime outbound
 * guard rejects private destinations that only DNS resolution can reveal.
 */
export function providerBaseUrlError(
  value: string,
):
  | typeof providerFormErrorKeys.baseUrlHttps
  | typeof providerFormErrorKeys.baseUrlPublic
  | null {
  const parsed = providerBaseUrlSchema.safeParse(value);
  if (!parsed.success) {
    return providerFormErrorKeys.baseUrlHttps;
  }

  if (isNonPublicHostname(new URL(parsed.data).hostname)) {
    return providerFormErrorKeys.baseUrlPublic;
  }

  return null;
}

export function normalizeProviderBaseUrl(value: string): string {
  try {
    return new URL(value.trim()).toString().replace(/\/+$/, "");
  } catch {
    return value.trim();
  }
}

export const providerFormSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, providerFormErrorKeys.displayNameRequired)
      .max(
        providerDisplayNameMaxLength,
        providerFormErrorKeys.displayNameRequired,
      ),
    baseUrl: z.string(),
    modelId: z
      .string()
      .trim()
      .min(1, providerFormErrorKeys.modelIdRequired)
      .max(providerModelIdMaxLength, providerFormErrorKeys.modelIdRequired),
    apiKey: z.string(),
    keyMode: z.enum(["keep", "replace"]),
    requestDimensions: z.boolean(),
    originalBaseUrl: z.string().optional(),
  })
  .superRefine((value, context) => {
    if (!value.baseUrl.trim()) {
      context.addIssue({
        code: "custom",
        message: providerFormErrorKeys.baseUrlRequired,
        path: ["baseUrl"],
      });
    } else {
      const baseUrlError = providerBaseUrlError(value.baseUrl);
      if (baseUrlError) {
        context.addIssue({
          code: "custom",
          message: baseUrlError,
          path: ["baseUrl"],
        });
      }
    }

    if (value.keyMode === "replace" && !value.apiKey.trim()) {
      context.addIssue({
        code: "custom",
        message: providerFormErrorKeys.apiKeyRequired,
        path: ["apiKey"],
      });
    }

    if (
      value.keyMode === "keep" &&
      value.originalBaseUrl?.trim() &&
      normalizeProviderBaseUrl(value.baseUrl) !==
        normalizeProviderBaseUrl(value.originalBaseUrl)
    ) {
      context.addIssue({
        code: "custom",
        message: providerFormErrorKeys.apiKeyRequiredForBaseUrlChange,
        path: ["apiKey"],
      });
    }
  });

export type ProviderFormValues = z.infer<typeof providerFormSchema>;
