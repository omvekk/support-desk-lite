import { parseConfig, serverEnvSchema } from "../src/config/schema.ts";

// Fail before Next.js creates its HTTP listener.
try {
  parseConfig(serverEnvSchema, {
    API_INTERNAL_URL: process.env.API_INTERNAL_URL,
    BUSINESS_READ_ONLY: process.env.BUSINESS_READ_ONLY,
  });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
await import("../server.js");
