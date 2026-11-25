import "server-only";
import { parseConfig, serverEnvSchema } from "./schema";

let config: ReturnType<typeof getServerEnv> | undefined;
export function getServerEnv(): {
  API_INTERNAL_URL: string;
  BUSINESS_READ_ONLY: boolean;
} {
  config ??= parseConfig(serverEnvSchema, {
    API_INTERNAL_URL: process.env.API_INTERNAL_URL,
    BUSINESS_READ_ONLY: process.env.BUSINESS_READ_ONLY,
  });
  return config;
}
