import { clientEnvSchema, parseConfig } from "./schema";

export const clientEnv = parseConfig(clientEnvSchema, {
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
});
