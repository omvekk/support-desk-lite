import "server-only";
import { parseConfig, serverEnvSchema } from "./schema";

let config: ReturnType<typeof getServerEnv> | undefined;
export function getServerEnv(): { API_INTERNAL_URL: string } {
  config ??= parseConfig(serverEnvSchema, {
    API_INTERNAL_URL: process.env.API_INTERNAL_URL,
  });
  return config;
}
