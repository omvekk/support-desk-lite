import { existsSync } from 'node:fs';

// Both src/config and dist/config resolve to the application directory.
// Production receives configuration only from its container/platform.
if (process.env.NODE_ENV !== 'production') {
  const path = new URL('../../.env.local', import.meta.url);
  if (existsSync(path)) process.loadEnvFile(path);
}
