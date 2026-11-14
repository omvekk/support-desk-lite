import { describe, expect, it } from 'vitest';
import {
  type ApiHealthResponse,
  type ApiSuccessResponse,
  apiErrorResponseSchema,
  apiHealthQuerySchema,
  apiHealthResponseSchema,
  apiHealthSuccessResponseSchema,
  createPublicReplyRequestSchema,
  createPublicReplyWithStatusRequestSchema,
  createTicketRequestSchema,
  createTicketStatusChangeRequestSchema,
  currentUserSchema,
  currentUserSuccessResponseSchema,
  publicReplyOperationRequestSchema,
  ticketAnalysisSubmissionSuccessResponseSchema,
  ticketCreateSuccessResponseSchema,
  ticketStateChangeSchema,
} from './index.js';

describe('API contracts', () => {
  it('validates the API health query', () => {
    expect(apiHealthQuerySchema.parse({ verbose: 'false' })).toEqual({ verbose: 'false' });
    expect(apiHealthQuerySchema.safeParse({ verbose: 'sometimes' }).success).toBe(false);
  });

  it('validates endpoint data and the shared success envelope', () => {
    const value: ApiHealthResponse = { status: 'ok', apiVersion: 'v1' };
    const response: ApiSuccessResponse<ApiHealthResponse> = {
      success: true,
      data: value,
      meta: { requestId: 'request-123' },
    };

    expect(apiHealthResponseSchema.parse(value)).toEqual(value);
    expect(apiHealthSuccessResponseSchema.parse(response)).toEqual(response);
    expect(apiHealthSuccessResponseSchema.safeParse({ success: false, data: value }).success).toBe(
      false,
    );
  });

  it('validates shared error responses and structured validation issues', () => {
    const response = {
      success: false as const,
      error: {
        code: 'VALIDATION_ERROR' as const,
        message: 'Invalid request parameters',
        issues: [
          {
            source: 'json' as const,
            path: ['items', 0, 'name'],
            code: 'invalid_type' as const,
            message: 'Invalid value type',
          },
        ],
      },
      meta: { requestId: 'request-123' },
    };

    expect(apiErrorResponseSchema.parse(response)).toEqual(response);
    expect(
      apiErrorResponseSchema.safeParse({ ...response, error: { code: 'UNKNOWN' } }).success,
    ).toBe(false);
  });

  it('validates the server-controlled current-user role and status contract', () => {
    const currentUser = {
      id: 'user-123',
      name: 'Lin Zhixia',
      email: 'lin@example.test',
      role: 'customer',
      status: 'active',
    } as const;

    expect(currentUserSchema.parse(currentUser)).toEqual(currentUser);
    expect(
      currentUserSuccessResponseSchema.parse({
        success: true,
        data: { ...currentUser, businessWritesAllowed: true },
        meta: { requestId: 'request-123' },
      }),
    ).toMatchObject({ data: { ...currentUser, businessWritesAllowed: true } });
    expect(currentUserSchema.safeParse({ ...currentUser, role: 'owner' }).success).toBe(false);
    expect(currentUserSchema.safeParse({ ...currentUser, status: 'suspended' }).success).toBe(
      false,
    );
  });

  it('accepts only the customer-provided ticket subject and initial description', () => {
    expect(
      createTicketRequestSchema.parse({
        subject: 'Export report times out',
        description: 'Exporting more than 5,000 rows returns a 504 error.',
      }),
    ).toEqual({
      subject: 'Export report times out',
      description: 'Exporting more than 5,000 rows returns a 504 error.',
    });
    expect(
      createTicketRequestSchema.safeParse({
        subject: 'abc',
        description: 'short',
        category: 'technical',
        assigneeId: 'agent-1',
      }).success,
    ).toBe(false);
    expect(
      createTicketRequestSchema.safeParse({
        subject: 'Export report times out',
        description: 'Exporting more than 5,000 rows returns a 504 error.',
        category: 'technical',
        priority: 'high',
        assigneeId: 'agent-1',
      }).success,
    ).toBe(false);
  });

  it('validates the default values and UTC timestamp returned after ticket creation', () => {
    expect(
      ticketCreateSuccessResponseSchema.parse({
        success: true,
        data: {
          id: '123e4567-e89b-42d3-a456-426614174000',
          number: 'SD-1048',
          subject: 'Export report times out',
          status: 'open',
          category: 'other',
          priority: 'medium',
          createdAt: '2026-11-03T08:30:00.000Z',
        },
        meta: { requestId: 'request-123' },
      }).data,
    ).toMatchObject({ status: 'open', category: 'other', priority: 'medium' });

    expect(
      ticketCreateSuccessResponseSchema.safeParse({
        success: true,
        data: {
          id: '123e4567-e89b-42d3-a456-426614174000',
          number: 'SD-1048',
          subject: 'Export report times out',
          status: 'open',
          category: 'other',
          priority: 'medium',
          createdAt: '2026-11-03 08:30:00',
        },
        meta: { requestId: 'request-123' },
      }).success,
    ).toBe(false);
  });

  it('validates the durable manual analysis submission receipt', () => {
    const response = {
      success: true as const,
      data: {
        ticketId: '123e4567-e89b-42d3-a456-426614174000',
        submissionId: '123e4567-e89b-42d3-a456-426614174001',
        status: 'pending' as const,
        failureReason: null,
        createdAt: '2026-11-03T08:30:00.000Z',
      },
      meta: { requestId: 'request-123' },
    };

    expect(ticketAnalysisSubmissionSuccessResponseSchema.parse(response)).toEqual(response);
    expect(
      ticketAnalysisSubmissionSuccessResponseSchema.safeParse({
        ...response,
        data: { ...response.data, status: 'completed' },
      }).success,
    ).toBe(false);
    expect(
      ticketAnalysisSubmissionSuccessResponseSchema.safeParse({
        ...response,
        data: { ...response.data, unexpected: 'provider detail' },
      }).success,
    ).toBe(false);
  });

  it('keeps customer replies body-only while defining staff reply intents and direct in-progress transitions', () => {
    const ordinaryReply = { body: 'The issue is still happening.' };
    expect(createPublicReplyRequestSchema.parse(ordinaryReply)).toEqual(ordinaryReply);
    expect(
      createPublicReplyRequestSchema.safeParse({ ...ordinaryReply, intent: 'resolved' }).success,
    ).toBe(false);

    expect(
      createPublicReplyWithStatusRequestSchema.parse({ ...ordinaryReply, intent: 'resolved' }),
    ).toEqual({ ...ordinaryReply, intent: 'resolved' });
    expect(
      publicReplyOperationRequestSchema.safeParse({ ...ordinaryReply, intent: 'open' }).success,
    ).toBe(false);

    expect(createTicketStatusChangeRequestSchema.parse({ status: 'in_progress' })).toEqual({
      status: 'in_progress',
    });
    expect(
      createTicketStatusChangeRequestSchema.safeParse({ status: 'waiting_customer' }).success,
    ).toBe(false);
    expect(
      createTicketStatusChangeRequestSchema.safeParse({ status: 'in_progress', reply: 'x' })
        .success,
    ).toBe(false);

    expect(
      ticketStateChangeSchema.parse({
        id: '123e4567-e89b-42d3-a456-426614174000',
        previousStatus: 'resolved',
        status: 'closed',
        updatedAt: '2026-11-03T08:30:00.000Z',
      }).status,
    ).toBe('closed');
  });
});
