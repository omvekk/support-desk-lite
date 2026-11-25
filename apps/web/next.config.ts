import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import {
  clientEnvSchema,
  parseConfig,
  serverEnvSchema,
} from "./src/config/schema";

parseConfig(clientEnvSchema, {
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
});

if (process.env.NODE_ENV === "development") {
  parseConfig(serverEnvSchema, {
    API_INTERNAL_URL: process.env.API_INTERNAL_URL,
    BUSINESS_READ_ONLY: process.env.BUSINESS_READ_ONLY,
  });
}

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: new URL("../..", import.meta.url).pathname,
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
