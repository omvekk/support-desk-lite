import type {
  ApiErrorResponse,
  CurrentUserSuccessResponse,
  TicketAssigneeUpdateRequest,
  TicketCreateSuccessResponse,
  TicketDetailSuccessResponse,
  TicketFieldsUpdateRequest,
  TicketStateChangeSuccessResponse,
} from '@repo/contracts';

const createdAt = '2026-11-03T12:00:00.000Z';
const ticketId = '8baf387c-7706-4a0c-85e9-30adb616c7b1';

export const openApiExamples = {
  createTicket: {
    request: {
      subject: 'Invoice export omits selected dates',
      description:
        'The fictional invoice export leaves out rows after I apply a custom date range.',
    },
    response: {
      success: true,
      data: {
        id: ticketId,
        number: 'SD-2042',
        subject: 'Invoice export omits selected dates',
        status: 'open',
        category: 'other',
        priority: 'medium',
        createdAt,
      },
      meta: { requestId: '9ecf8ca4-872c-4a6e-9517-4df718b53010' },
    } satisfies TicketCreateSuccessResponse,
  },
  currentUser: {
    success: true,
    data: {
      id: 'agent-42',
      name: 'Jordan Lee',
      email: 'jordan.lee@example.test',
      role: 'agent',
      status: 'active',
      businessWritesAllowed: true,
    },
    meta: { requestId: '12dc2646-a3a2-4a89-8ff0-522d4d8bccb1' },
  } satisfies CurrentUserSuccessResponse,
  customerTicketDetail: {
    success: true,
    data: {
      viewerRole: 'customer',
      ticket: {
        id: ticketId,
        number: 'SD-2042',
        subject: 'Invoice export omits selected dates',
        status: 'resolved',
        category: 'technical',
        createdAt,
        updatedAt: '2026-11-03T13:00:00.000Z',
        assigneeName: 'Riley Chen',
      },
      events: [
        {
          id: 'ea0a8a86-b181-4a2c-97d8-57ad2043828f',
          type: 'created',
          createdAt,
        },
        {
          id: '82ea4ad8-068b-4d52-9678-9900c31cc0c2',
          type: 'status_changed',
          previousValue: 'in_progress',
          newValue: 'resolved',
          createdAt: '2026-11-03T13:00:00.000Z',
        },
      ],
    },
    meta: { requestId: '5c3ddf84-bbb6-477a-a781-11fcd993208f' },
  } satisfies TicketDetailSuccessResponse,
  staffTicketDetail: {
    success: true,
    data: {
      viewerRole: 'agent',
      ticket: {
        id: ticketId,
        number: 'SD-2042',
        subject: 'Invoice export omits selected dates',
        status: 'in_progress',
        category: 'technical',
        priority: 'high',
        categoryManuallyConfirmed: false,
        priorityManuallyConfirmed: true,
        customerId: 'customer-42',
        customerName: 'Taylor Park',
        assigneeId: 'agent-42',
        createdAt,
        updatedAt: '2026-11-03T13:00:00.000Z',
        assigneeName: 'Jordan Lee',
      },
      analysis: {
        submissionId: '123e4567-e89b-42d3-a456-426614174042',
        status: 'completed',
        createdAt,
        startedAt: createdAt,
        finishedAt: '2026-11-03T12:01:00.000Z',
        basic: {
          status: 'completed',
          category: 'technical',
          priority: 'high',
          summary: 'A custom date range omits rows from the fictional export.',
          completedAt: '2026-11-03T12:00:30.000Z',
        },
        reply: {
          status: 'ready',
          suggestedReply: 'Thanks for the report. We are checking the custom date range export.',
        },
      },
      events: [
        {
          id: 'ea0a8a86-b181-4a2c-97d8-57ad2043828f',
          type: 'created',
          createdAt,
        },
        {
          id: 'a89964b7-72d6-43fa-ab45-dd30e48c0756',
          type: 'assigned',
          previousAssigneeName: null,
          assigneeName: 'Jordan Lee',
          createdAt,
        },
      ],
    },
    meta: { requestId: 'e17919d5-461a-4efb-b6d7-35077afefb2d' },
  } satisfies TicketDetailSuccessResponse,
  assignAgent: {
    assigneeId: 'agent-42',
  } satisfies TicketAssigneeUpdateRequest,
  confirmFields: {
    category: 'technical',
    priority: 'high',
  } satisfies TicketFieldsUpdateRequest,
  closeResolvedTicket: {
    success: true,
    data: {
      id: ticketId,
      previousStatus: 'resolved',
      status: 'closed',
      updatedAt: '2026-11-03T14:00:00.000Z',
    },
    meta: { requestId: '6a921654-64b8-4d65-b500-e8090aeecc7a' },
  } satisfies TicketStateChangeSuccessResponse,
  errors: {
    invalidSubject: {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        issues: [
          {
            source: 'json',
            path: ['subject'],
            code: 'too_small',
            message: 'Value is too small',
          },
        ],
      },
      meta: { requestId: '40f33566-cc7d-48ac-880b-b201176f5dc2' },
    } satisfies ApiErrorResponse,
    missingSession: {
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication is required' },
      meta: { requestId: '89a61c7c-14ef-433e-8224-79f5c82ca39b' },
    } satisfies ApiErrorResponse,
    forbiddenAction: {
      success: false,
      error: { code: 'FORBIDDEN', message: 'Access is forbidden' },
      meta: { requestId: 'd4496c6e-8ecc-4f23-8d73-471a9d26fb20' },
    } satisfies ApiErrorResponse,
    publicReadOnly: {
      success: false,
      error: {
        code: 'READ_ONLY_MODE',
        message: 'Business writes are disabled in read-only mode',
      },
      meta: { requestId: 'cbe8eaed-2fe8-4bc4-9014-f15b95c56e33' },
    } satisfies ApiErrorResponse,
    outsideRoleScope: {
      success: false,
      error: { code: 'NOT_FOUND', message: 'Resource not found' },
      meta: { requestId: 'd9ced9dd-b50e-4b7b-92e4-a814f94d3e94' },
    } satisfies ApiErrorResponse,
    stateConflict: {
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'Only a finally failed analysis can be resubmitted',
      },
      meta: { requestId: '8d7c662d-6358-4c05-80ad-78785de2e203' },
    } satisfies ApiErrorResponse,
    notResolved: {
      success: false,
      error: { code: 'CONFLICT', message: 'Only Resolved tickets can be closed' },
      meta: { requestId: '3367be86-7bb3-4b4d-8abe-eec1c3f937a6' },
    } satisfies ApiErrorResponse,
    concurrentChange: {
      success: false,
      error: { code: 'CONFLICT', message: 'The ticket changed before closure' },
      meta: { requestId: 'b09bca67-14f0-4ed8-a901-bd875fe263eb' },
    } satisfies ApiErrorResponse,
    invalidAssignee: {
      success: false,
      error: { code: 'INVALID_ASSIGNEE', message: 'Assignee must be an Active Agent' },
      meta: { requestId: '09ad8620-5e4d-41a5-96b3-60adf37d1f70' },
    } satisfies ApiErrorResponse,
    unexpectedFailure: {
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' },
      meta: { requestId: '12a9f88a-6975-41a6-9cdb-49716d8384ac' },
    } satisfies ApiErrorResponse,
  },
} as const;
