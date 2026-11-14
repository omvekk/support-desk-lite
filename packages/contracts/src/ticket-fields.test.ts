import { describe, expect, it } from 'vitest';
import {
  ticketDetailSchema,
  ticketFieldsUpdateRequestSchema,
  ticketFieldsUpdateSuccessResponseSchema,
} from './schemas.js';

describe('ticket field update contracts', () => {
  it('accepts a strict independently-submitted category or priority field', () => {
    expect(ticketFieldsUpdateRequestSchema.parse({ category: 'technical' })).toEqual({
      category: 'technical',
    });
    expect(ticketFieldsUpdateRequestSchema.parse({ priority: 'high' })).toEqual({
      priority: 'high',
    });
    expect(
      ticketFieldsUpdateRequestSchema.parse({ category: 'technical', priority: 'high' }),
    ).toEqual({ category: 'technical', priority: 'high' });
  });

  it('rejects empty updates, non-enum values, and client-supplied confirmation flags', () => {
    expect(ticketFieldsUpdateRequestSchema.safeParse({}).success).toBe(false);
    expect(ticketFieldsUpdateRequestSchema.safeParse({ category: 'support' }).success).toBe(false);
    expect(ticketFieldsUpdateRequestSchema.safeParse({ priority: 'urgent' }).success).toBe(false);
    expect(
      ticketFieldsUpdateRequestSchema.safeParse({
        category: 'technical',
        categoryManuallyConfirmed: true,
      }).success,
    ).toBe(false);
  });

  it('validates staff update responses with independent confirmation flags', () => {
    expect(
      ticketFieldsUpdateSuccessResponseSchema.parse({
        success: true,
        data: {
          ticketId: '123e4567-e89b-42d3-a456-426614174000',
          category: 'technical',
          priority: 'medium',
          categoryManuallyConfirmed: true,
          priorityManuallyConfirmed: false,
          updatedAt: '2026-11-03T08:30:00.000Z',
        },
        meta: { requestId: 'request-123' },
      }).data,
    ).toMatchObject({
      category: 'technical',
      priority: 'medium',
      categoryManuallyConfirmed: true,
      priorityManuallyConfirmed: false,
    });
  });

  it('includes confirmation flags only in staff ticket details', () => {
    const customerDetail = {
      viewerRole: 'customer' as const,
      ticket: {
        id: '123e4567-e89b-42d3-a456-426614174000',
        number: 'SD-1048',
        subject: 'Export report times out',
        status: 'open' as const,
        category: 'technical' as const,
        createdAt: '2026-11-03T08:30:00.000Z',
        updatedAt: '2026-11-03T08:30:00.000Z',
        assigneeName: 'Chen Mu',
      },
      events: [],
    };
    const staffDetail = {
      viewerRole: 'admin' as const,
      ticket: {
        ...customerDetail.ticket,
        priority: 'medium' as const,
        categoryManuallyConfirmed: true,
        priorityManuallyConfirmed: false,
        customerId: 'customer-1',
        customerName: 'Lin Zhixia',
        assigneeId: 'agent-1',
      },
      analysis: null,
      events: [],
    };

    expect(ticketDetailSchema.parse(staffDetail)).toEqual(staffDetail);
    expect(
      ticketDetailSchema.safeParse({
        ...customerDetail,
        ticket: { ...customerDetail.ticket, categoryManuallyConfirmed: true },
      }).success,
    ).toBe(false);
  });
});
