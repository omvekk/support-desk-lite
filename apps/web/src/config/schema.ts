import { z } from "zod";

const apiUrl = z.string().refine((value) => {
  try {
    const url = new URL(value);
    return (
      /^https?:\/\//.test(value) &&
      value === value.trim() &&
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      (value === url.origin || value === `${url.origin}/`) &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}, "Expected absolute HTTP(S) API base URL without credentials, path, query or fragment");

export const clientEnvSchema = z.object({ NEXT_PUBLIC_API_URL: apiUrl });
export const serverEnvSchema = z.object({
  API_INTERNAL_URL: apiUrl,
  BUSINESS_READ_ONLY: z
    .enum(["true", "false"])
    .transform((value) => value === "true"),
});

export function parseConfig<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Error(
      "Invalid Web configuration: " +
        result.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
    );
  }
  return result.data;
}
