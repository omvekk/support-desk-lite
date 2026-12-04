import { createHash } from 'node:crypto';

export const demoTicketFixtureKeys = [
  'invitation-delivery',
  'csv-encoding',
  'webhook-duplicates',
  'invoice-address',
  'report-copy',
  'workspace-export',
  'recovery-email',
  'webhook-retry-duplicates',
  'invoice-pdf-timeout',
  'sso-metadata-refresh',
  'api-key-rotation-notice',
] as const;

export type DemoTicketFixtureKey = (typeof demoTicketFixtureKeys)[number];

export function demoFixtureUuid(suffix: string): string {
  const chars = Array.from(
    createHash('sha256')
      .update(`support-desk-lite/demo-fixture/v1/${suffix}`)
      .digest('hex')
      .slice(0, 32),
  );
  chars[12] = '4';
  const versionChar = chars[16] ?? '0';
  chars[16] = ((Number.parseInt(versionChar, 16) & 0x3) | 0x8).toString(16);
  const hex = chars.join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function demoTicketId(fixtureKey: string): string {
  return demoFixtureUuid(`ticket/${fixtureKey}`);
}

export function allDemoTicketIds(): string[] {
  return demoTicketFixtureKeys.map((key) => demoTicketId(key));
}
