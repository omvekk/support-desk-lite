import { createHash } from 'node:crypto';
import { createDbClient } from '@repo/db';

const demoTicketKeys = [
  'invitation-delivery',
  'csv-encoding',
  'webhook-duplicates',
  'invoice-address',
  'report-copy',
  'workspace-export',
  'recovery-email',
] as const;

function demoTicketId(fixtureKey: string): string {
  const chars = Array.from(
    createHash('sha256')
      .update(`support-desk-lite/demo-fixture/v1/ticket/${fixtureKey}`)
      .digest('hex')
      .slice(0, 32),
  );
  chars[12] = '4';
  chars[16] = ((Number.parseInt(chars[16] ?? '0', 16) & 0x3) | 0x8).toString(16);
  const hex = chars.join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const databaseUrl = process.env.DATABASE_URL ?? process.env.TEST_DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL or TEST_DATABASE_URL is required.');
}

const database = createDbClient(databaseUrl);
const demoIds = demoTicketKeys.map((key) => demoTicketId(key));

try {
  await database.pool.query('DELETE FROM ticket WHERE NOT (id = ANY($1::uuid[]))', [demoIds]);
} finally {
  await database.pool.end();
}
