import { describe, expect, it } from 'vitest';
import { supportOverviewSchema, supportOverviewSuccessResponseSchema } from './index.js';

const counts = {
  open: 2,
  in_progress: 1,
  waiting_customer: 1,
  resolved: 0,
};

const ticket = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  number: 'SD-1042',
  subject: 'Export report times out',
  customerName: 'Lin Zhixia',
  status: 'in_progress',
  priority: 'high',
  updatedAt: '2026-11-03T09:45:00.000Z',
};

describe('support overview contracts', () => {
  it('validates the Agent assigned counts, recent tickets, and high-priority tickets', () => {
    expect(
      supportOverviewSchema.parse({
        viewerRole: 'agent',
        counts,
        recentTickets: [ticket],
        highPriorityTickets: [ticket],
      }),
    ).toEqual({
      viewerRole: 'agent',
      counts,
      recentTickets: [ticket],
      highPriorityTickets: [ticket],
    });
  });

  it('validates the Admin global counts and unassigned tickets', () => {
    expect(
      supportOverviewSchema.parse({
        viewerRole: 'admin',
        counts,
        unassignedCount: 1,
        unassignedTickets: [ticket],
      }),
    ).toEqual({
      viewerRole: 'admin',
      counts,
      unassignedCount: 1,
      unassignedTickets: [ticket],
    });
  });

  it('rejects Customer views, internal ticket data, invalid counts, and non-UTC timestamps', () => {
    expect(
      supportOverviewSchema.safeParse({
        viewerRole: 'customer',
        counts,
        recentTickets: [],
      }).success,
    ).toBe(false);
    expect(
      supportOverviewSchema.safeParse({
        viewerRole: 'agent',
        counts,
        recentTickets: [{ ...ticket, internalNote: 'staff-only' }],
        highPriorityTickets: [],
      }).success,
    ).toBe(false);
    expect(
      supportOverviewSchema.safeParse({
        viewerRole: 'admin',
        counts: { ...counts, open: -1 },
        unassignedCount: 0,
        unassignedTickets: [],
      }).success,
    ).toBe(false);
    expect(
      supportOverviewSchema.safeParse({
        viewerRole: 'agent',
        counts,
        recentTickets: [{ ...ticket, updatedAt: '2026-11-03 09:45:00' }],
        highPriorityTickets: [],
      }).success,
    ).toBe(false);
  });

  it('validates the success envelope', () => {
    const response = {
      success: true as const,
      data: {
        viewerRole: 'admin' as const,
        counts,
        unassignedCount: 1,
        unassignedTickets: [ticket],
      },
      meta: { requestId: 'request-123' },
    };

    expect(supportOverviewSuccessResponseSchema.parse(response)).toEqual(response);
  });
});
