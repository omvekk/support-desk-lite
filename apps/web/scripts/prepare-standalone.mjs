import { cpSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";

const target = ".next/standalone/apps/web";
cpSync(".next/static", `${target}/.next/static`, { recursive: true });
if (existsSync("public")) {
  cpSync("public", `${target}/public`, { recursive: true });
}

cpSync("src/config/schema.ts", `${target}/src/config/schema.ts`, {
  recursive: true,
});
cpSync("scripts/start-server.mjs", `${target}/scripts/start-server.mjs`, {
  recursive: true,
});

// Next bundles Zod into server chunks; the pre-listen Node entry needs the package itself.
const require = createRequire(import.meta.url);
cpSync(
  dirname(require.resolve("zod/package.json")),
  `${target}/node_modules/zod`,
  {
    recursive: true,
    dereference: true,
  },
);
