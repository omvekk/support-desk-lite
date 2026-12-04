import { describe, expect, it } from 'vitest';
import { allDemoTicketIds, demoTicketFixtureKeys, demoTicketId } from './demo-fixture-ids.js';

describe('demo fixture ticket ids', () => {
  it('derives stable ids for every seeded fixture key', () => {
    expect(demoTicketFixtureKeys).toHaveLength(10);
    const ids = allDemoTicketIds();
    expect(new Set(ids).size).toBe(ids.length);
    expect(demoTicketId('invoice-address')).toBe(ids[3]);
  });
});
