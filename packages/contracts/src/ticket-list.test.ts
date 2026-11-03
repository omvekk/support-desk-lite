import { describe, expect, it } from 'vitest';
import { ticketListQuerySchema, ticketListSuccessResponseSchema } from './index.js';

describe('ticket list contracts', () => {
  it('defaults to the first page and rejects malformed list queries', () => {
    expect(ticketListQuerySchema.parse({})).toEqual({ page: 1, pageSize: 10 });
    expect(
      ticketListQuerySchema.parse({ page: '2', pageSize: '25', status: 'waiting_customer' }),
    ).toEqual({ page: 2, pageSize: 25, status: 'waiting_customer' });
    expect(ticketListQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(ticketListQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
    expect(ticketListQuerySchema.safeParse({ status: 'waiting' }).success).toBe(false);
    expect(ticketListQuerySchema.safeParse({ assigneeId: '' }).success).toBe(false);
    expect(ticketListQuerySchema.safeParse({ assigneeId: 'x'.repeat(129) }).success).toBe(false);
    expect(ticketListQuerySchema.safeParse({ search: 'x'.repeat(201) }).success).toBe(false);
    expect(ticketListQuerySchema.safeParse({ category: 'technical_issue' }).success).toBe(false);
    expect(ticketListQuerySchema.safeParse({ priority: 'urgent' }).success).toBe(false);
  });

  it('accepts combined list filters and trims the search term', () => {
    expect(
      ticketListQuerySchema.parse({
        page: '2',
        pageSize: '25',
        status: 'waiting_customer',
        category: 'technical',
        priority: 'high',
        assigneeId: 'unassigned',
        search: ' SD-1042 ',
      }),
    ).toEqual({
      page: 2,
      pageSize: 25,
      status: 'waiting_customer',
      category: 'technical',
      priority: 'high',
      assigneeId: 'unassigned',
      search: 'SD-1042',
    });
  });

  it('validates role-specific list fields, status counts, pagination, and UTC activity times', () => {
    const response = {
      success: true as const,
      data: {
        viewerRole: 'customer' as const,
        items: [
          {
            id: '123e4567-e89b-42d3-a456-426614174000',
            number: 'SD-1042',
            subject: 'Export report times out',
            status: 'in_progress',
            createdAt: '2026-11-01T10:00:00.000Z',
            updatedAt: '2026-11-03T09:45:00.000Z',
            assigneeName: 'Chen Mu',
          },
        ],
        counts: {
          all: 1,
          byStatus: {
            open: 0,
            in_progress: 1,
            waiting_customer: 0,
            resolved: 0,
            closed: 0,
          },
        },
        pagination: { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 },
      },
      meta: { requestId: 'request-123' },
    };

    expect(ticketListSuccessResponseSchema.parse(response)).toEqual(response);
    expect(
      ticketListSuccessResponseSchema.safeParse({
        ...response,
        data: {
          ...response.data,
          items: [{ ...response.data.items[0], priority: 'high' }],
        },
      }).success,
    ).toBe(false);
    expect(
      ticketListSuccessResponseSchema.safeParse({
        ...response,
        data: {
          ...response.data,
          items: [{ ...response.data.items[0], updatedAt: '2026-11-03 09:45:00' }],
        },
      }).success,
    ).toBe(false);
  });

  it('includes current assignee choices only in the Admin list response', () => {
    const response = {
      success: true as const,
      data: {
        viewerRole: 'admin' as const,
        items: [
          {
            id: '123e4567-e89b-42d3-a456-426614174000',
            number: 'SD-1042',
            subject: 'Export report times out',
            status: 'in_progress',
            category: 'technical',
            priority: 'high',
            createdAt: '2026-11-01T10:00:00.000Z',
            updatedAt: '2026-11-03T09:45:00.000Z',
            assigneeId: 'agent-1',
            assigneeName: 'Chen Mu',
            customerName: 'Lin Zhixia',
          },
        ],
        assigneeOptions: [{ id: 'agent-1', name: 'Chen Mu' }],
        counts: {
          all: 1,
          byStatus: {
            open: 0,
            in_progress: 1,
            waiting_customer: 0,
            resolved: 0,
            closed: 0,
          },
        },
        pagination: { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 },
      },
      meta: { requestId: 'request-123' },
    };

    expect(ticketListSuccessResponseSchema.parse(response)).toEqual(response);
    expect(
      ticketListSuccessResponseSchema.safeParse({
        ...response,
        data: { ...response.data, viewerRole: 'agent' },
      }).success,
    ).toBe(false);
  });
});
