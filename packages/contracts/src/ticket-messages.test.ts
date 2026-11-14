import { describe, expect, it } from 'vitest';
import {
  createInternalNoteRequestSchema,
  createPublicReplyRequestSchema,
  ticketDetailSchema,
  ticketInternalNoteSuccessResponseSchema,
  ticketMessagesQuerySchema,
  ticketMessagesSuccessResponseSchema,
  ticketPublicReplySuccessResponseSchema,
} from './schemas.js';

const cursor = {
  beforeCreatedAt: '2026-11-03T08:30:00.000Z',
  beforeId: '123e4567-e89b-42d3-a456-426614174001',
};

describe('ticket message contracts', () => {
  it('keeps ticket metadata and events separate from paginated messages', () => {
    const customerDetail = {
      viewerRole: 'customer' as const,
      ticket: {
        id: '123e4567-e89b-42d3-a456-426614174010',
        number: 'SD-1048',
        subject: 'Export report times out',
        status: 'open' as const,
        category: 'other' as const,
        createdAt: '2026-11-03T08:30:00.000Z',
        updatedAt: '2026-11-03T08:30:00.000Z',
        assigneeName: null,
      },
      events: [],
    };

    expect(ticketDetailSchema.parse(customerDetail)).toEqual(customerDetail);
    expect(ticketDetailSchema.safeParse({ ...customerDetail, messages: [] }).success).toBe(false);
  });

  it('accepts only a nonempty public reply body and trims surrounding whitespace', () => {
    expect(
      createPublicReplyRequestSchema.parse({ body: '  Please check the export again.  ' }),
    ).toEqual({ body: 'Please check the export again.' });
    expect(createPublicReplyRequestSchema.safeParse({ body: '  ' }).success).toBe(false);
    expect(
      createPublicReplyRequestSchema.safeParse({ body: 'A valid reply', visibility: 'internal' })
        .success,
    ).toBe(false);
    expect(createPublicReplyRequestSchema.safeParse({ body: 'A'.repeat(4001) }).success).toBe(
      false,
    );
  });

  it('accepts stable keyset cursors only as a complete timestamp and message ID pair', () => {
    expect(ticketMessagesQuerySchema.parse({ limit: '20', ...cursor })).toEqual({
      limit: 20,
      ...cursor,
    });
    expect(ticketMessagesQuerySchema.parse({})).toEqual({ limit: 50 });
    expect(ticketMessagesQuerySchema.safeParse({ beforeId: cursor.beforeId }).success).toBe(false);
    expect(ticketMessagesQuerySchema.safeParse({ ...cursor, offset: '20' }).success).toBe(false);
    expect(ticketMessagesQuerySchema.safeParse({ limit: '1000' }).success).toBe(false);
  });

  it('keeps Customer message pages free of internal visibility fields', () => {
    const response = {
      success: true as const,
      data: {
        viewerRole: 'customer' as const,
        messages: [
          {
            id: '123e4567-e89b-42d3-a456-426614174002',
            authorName: 'Lin Zhixia',
            authorRole: 'customer' as const,
            body: 'Please check the export again.',
            createdAt: '2026-11-03T08:30:00.000Z',
          },
        ],
        page: { hasOlder: false, nextCursor: null },
      },
      meta: { requestId: 'request-123' },
    };

    expect(ticketMessagesSuccessResponseSchema.parse(response)).toEqual(response);
    expect(
      ticketMessagesSuccessResponseSchema.safeParse({
        ...response,
        data: {
          ...response.data,
          messages: [{ ...response.data.messages[0], visibility: 'public' }],
        },
      }).success,
    ).toBe(false);
  });

  it('validates the public reply result and ISO UTC activity timestamp', () => {
    const response = {
      success: true as const,
      data: {
        id: '123e4567-e89b-42d3-a456-426614174002',
        authorName: 'Lin Zhixia',
        authorRole: 'customer' as const,
        body: 'Please check the export again.',
        createdAt: '2026-11-03T08:30:00.000Z',
        status: 'in_progress' as const,
        updatedAt: '2026-11-03T08:30:00.000Z',
      },
      meta: { requestId: 'request-123' },
    };

    expect(ticketPublicReplySuccessResponseSchema.parse(response)).toEqual(response);
    expect(
      ticketPublicReplySuccessResponseSchema.safeParse({
        ...response,
        data: { ...response.data, updatedAt: '2026-11-03 08:30:00' },
      }).success,
    ).toBe(false);
  });

  it('accepts only an Internal Note body without client-controlled visibility', () => {
    expect(
      createInternalNoteRequestSchema.parse({ body: '  Please check the retry path.  ' }),
    ).toEqual({
      body: 'Please check the retry path.',
    });
    expect(createInternalNoteRequestSchema.safeParse({ body: '  ' }).success).toBe(false);
    expect(
      createInternalNoteRequestSchema.safeParse({ body: 'A valid note', visibility: 'public' })
        .success,
    ).toBe(false);
    expect(createInternalNoteRequestSchema.safeParse({ body: 'A'.repeat(4001) }).success).toBe(
      false,
    );
  });

  it('validates Internal Note responses as staff-only internal messages', () => {
    const response = {
      success: true as const,
      data: {
        id: '123e4567-e89b-42d3-a456-426614174002',
        authorName: 'Chen Mu',
        authorRole: 'agent' as const,
        visibility: 'internal' as const,
        body: 'Please check the retry path.',
        createdAt: '2026-11-03T08:30:00.000Z',
      },
      meta: { requestId: 'request-123' },
    };

    expect(ticketInternalNoteSuccessResponseSchema.parse(response)).toEqual(response);
    expect(
      ticketInternalNoteSuccessResponseSchema.safeParse({
        ...response,
        data: { ...response.data, authorRole: 'customer' },
      }).success,
    ).toBe(false);
    expect(
      ticketInternalNoteSuccessResponseSchema.safeParse({
        ...response,
        data: { ...response.data, visibility: 'public' },
      }).success,
    ).toBe(false);
  });
});
