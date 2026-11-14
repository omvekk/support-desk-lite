import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demoTicketFixtureKeys, demoTicketId } from '../src/demo/demo-fixture-ids.js';

const apiRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const outputDir = resolve(apiRoot, '../../apps/web/e2e/generated');
mkdirSync(outputDir, { recursive: true });

const payload = {
  tickets: demoTicketFixtureKeys.map((key) => ({
    key,
    id: demoTicketId(key),
  })),
};

writeFileSync(resolve(outputDir, 'demo-fixtures.json'), `${JSON.stringify(payload, null, 2)}\n`);
