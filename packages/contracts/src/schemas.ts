import { z } from 'zod';

export const apiHealthQuerySchema = z.object({
  verbose: z.enum(['true', 'false']).optional(),
});

export const apiHealthResponseSchema = z.object({
  status: z.literal('ok'),
  apiVersion: z.literal('v1'),
});

export const apiErrorCodeSchema = z.enum([
  'API_KEY_REQUIRED_FOR_BASE_URL_CHANGE',
  'BAD_REQUEST',
  'CONFLICT',
  'FORBIDDEN',
  'INTERNAL_SERVER_ERROR',
  'INVALID_ASSIGNEE',
  'INVALID_JSON',
  'METHOD_NOT_ALLOWED',
  'NOT_FOUND',
  'PAYLOAD_TOO_LARGE',
  'REQUEST_ERROR',
  'REQUEST_TIMEOUT',
  'READ_ONLY_MODE',
  'SESSION_REVOCATION_FAILED',
  'TOO_MANY_REQUESTS',
  'UNAUTHORIZED',
  'UNPROCESSABLE_ENTITY',
  'UNSUPPORTED_MEDIA_TYPE',
  'VALIDATION_ERROR',
]);

export const apiResponseMetaSchema = z
  .object({
    requestId: z
      .string()
      .min(1)
      .describe(
        'Server-generated correlation ID. It also appears in the X-Request-Id response header.',
      ),
  })
  .describe('Metadata shared by versioned business API responses.');

export const apiValidationIssueSchema = z
  .object({
    source: z
      .enum(['header', 'json', 'param', 'query'])
      .describe('Request component that failed validation.'),
    path: z
      .array(z.union([z.string(), z.number()]))
      .describe('Field path within the request component.'),
    code: z.enum([
      'custom',
      'invalid_format',
      'invalid_type',
      'invalid_value',
      'too_big',
      'too_small',
    ]),
    message: z.string().describe('Public, normalized validation message.'),
  })
  .describe('A normalized request validation issue; source and path identify the invalid field.');

export const apiErrorSchema = z.object({
  code: apiErrorCodeSchema,
  message: z.string(),
  issues: z.array(apiValidationIssueSchema).optional(),
});

export const apiErrorResponseSchema = z
  .object({
    success: z.literal(false),
    error: apiErrorSchema,
    meta: apiResponseMetaSchema,
  })
  .describe('Versioned business API error envelope. HTTP status semantics are preserved.');

export const apiSuccessResponseSchema = <T extends z.ZodType>(dataSchema: T) =>
  z
    .object({
      success: z.literal(true),
      data: dataSchema,
      meta: apiResponseMetaSchema,
    })
    .describe('Versioned business API success envelope.');

export const apiHealthSuccessResponseSchema = apiSuccessResponseSchema(apiHealthResponseSchema);

export const userRoleSchema = z
  .enum(['customer', 'agent', 'admin'])
  .describe('The account’s single server-assigned business role.');
export const userStatusSchema = z.enum(['active', 'disabled']);

export const currentUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.email(),
  role: userRoleSchema,
  status: userStatusSchema,
});

export const currentUserResponseSchema = currentUserSchema.extend({
  businessWritesAllowed: z.boolean(),
});

export const currentUserSuccessResponseSchema = apiSuccessResponseSchema(currentUserResponseSchema);

export const ticketStatusSchema = z
  .enum(['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'])
  .describe(
    'Lifecycle state. Resolved means support work is complete; Closed is the Customer-confirmed terminal, read-only state.',
  );

export const ticketCategorySchema = z
  .enum(['account', 'usage', 'technical', 'billing', 'feature', 'other'])
  .describe('Canonical API category value; UI translations do not change the stored value.');

export const ticketPrioritySchema = z
  .enum(['low', 'medium', 'high'])
  .describe('Canonical API priority value.');

export const createTicketRequestSchema = z
  .object({
    subject: z
      .string()
      .trim()
      .min(4)
      .max(120)
      .describe('Customer-provided subject, trimmed before validation.'),
    description: z
      .string()
      .trim()
      .min(10)
      .max(2000)
      .describe('Customer-provided original problem description, trimmed before validation.'),
  })
  .strict()
  .describe(
    'Fields a Customer may provide when creating a ticket. Assignment and classification are server-managed.',
  );

export const ticketIdParamsSchema = z.object({ ticketId: z.uuid() });

const ticketAssignableAgentSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
  })
  .strict();

export const ticketAssignableAgentsSchema = z
  .object({
    agents: z.array(ticketAssignableAgentSchema),
  })
  .strict();

export const ticketAssignableAgentsSuccessResponseSchema = apiSuccessResponseSchema(
  ticketAssignableAgentsSchema,
);

export const ticketAssigneeUpdateRequestSchema = z
  .object({
    assigneeId: z.string().min(1).nullable(),
  })
  .strict();

export const ticketAssigneeUpdateSchema = z
  .object({
    ticketId: z.uuid(),
    assigneeId: z.string().nullable(),
    assigneeName: z.string().nullable(),
    updatedAt: z.iso.datetime({ offset: false }),
  })
  .strict();

export const ticketAssigneeUpdateSuccessResponseSchema = apiSuccessResponseSchema(
  ticketAssigneeUpdateSchema,
);

export const ticketFieldsUpdateRequestSchema = z
  .object({
    category: ticketCategorySchema.optional(),
    priority: ticketPrioritySchema.optional(),
  })
  .strict()
  .refine((fields) => fields.category !== undefined || fields.priority !== undefined, {
    message: 'At least one ticket field must be submitted',
  });

export const ticketFieldsUpdateSchema = z
  .object({
    ticketId: z.uuid(),
    category: ticketCategorySchema,
    priority: ticketPrioritySchema,
    categoryManuallyConfirmed: z.boolean(),
    priorityManuallyConfirmed: z.boolean(),
    updatedAt: z.iso.datetime({ offset: false }),
  })
  .strict();

export const ticketFieldsUpdateSuccessResponseSchema =
  apiSuccessResponseSchema(ticketFieldsUpdateSchema);

export const ticketCreatedSchema = z.object({
  id: z.uuid(),
  number: z.string().regex(/^SD-\d{4,}$/),
  subject: z.string(),
  status: ticketStatusSchema,
  category: ticketCategorySchema,
  priority: ticketPrioritySchema,
  createdAt: z.iso.datetime({ offset: false }),
});

export const ticketCreateSuccessResponseSchema = apiSuccessResponseSchema(ticketCreatedSchema);

const ticketCreatedEventSchema = z
  .object({
    id: z.uuid(),
    type: z.literal('created'),
    createdAt: z.iso.datetime({ offset: false }),
  })
  .strict();

const ticketAssignedEventSchema = z
  .object({
    id: z.uuid(),
    type: z.literal('assigned'),
    createdAt: z.iso.datetime({ offset: false }),
    previousAssigneeName: z.string().nullable(),
    assigneeName: z.string().nullable(),
  })
  .strict();

const ticketAgentDisabledEventSchema = z
  .object({
    id: z.uuid(),
    type: z.literal('agent_disabled'),
    createdAt: z.iso.datetime({ offset: false }),
    actorName: z.string().nullable(),
    formerAssigneeName: z.string().nullable(),
    reason: z.literal('agent_disabled'),
  })
  .strict();

const ticketStatusChangedEventSchema = z
  .object({
    id: z.uuid(),
    type: z.literal('status_changed'),
    previousValue: ticketStatusSchema,
    newValue: ticketStatusSchema,
    createdAt: z.iso.datetime({ offset: false }),
  })
  .strict();

const customerTicketEventSchema = z.discriminatedUnion('type', [
  ticketCreatedEventSchema,
  ticketStatusChangedEventSchema,
]);

const ticketDetailEventSchema = z.discriminatedUnion('type', [
  ticketCreatedEventSchema,
  ticketAssignedEventSchema,
  ticketAgentDisabledEventSchema,
  ticketStatusChangedEventSchema,
]);

const customerTicketSchema = z
  .object({
    id: z.uuid(),
    number: z.string().regex(/^SD-\d{4,}$/),
    subject: z.string(),
    status: ticketStatusSchema,
    category: ticketCategorySchema,
    createdAt: z.iso.datetime({ offset: false }),
    updatedAt: z.iso.datetime({ offset: false }),
    assigneeName: z.string().nullable(),
  })
  .strict();

const staffTicketSchema = customerTicketSchema.extend({
  priority: ticketPrioritySchema,
  categoryManuallyConfirmed: z.boolean(),
  priorityManuallyConfirmed: z.boolean(),
  customerId: z.string().min(1),
  customerName: z.string(),
  assigneeId: z.string().nullable(),
});

export const ticketAnalysisStatusSchema = z.enum(['pending', 'processing', 'completed', 'failed']);

export const ticketAnalysisFailureSchema = z.enum([
  'provider_unavailable',
  'invalid_response',
  'timed_out',
]);

export const ticketAnalysisSubmissionSchema = z
  .object({
    ticketId: z.uuid(),
    submissionId: z.uuid(),
    status: z.enum(['pending', 'failed']),
    failureReason: ticketAnalysisFailureSchema.nullable(),
    createdAt: z.iso.datetime({ offset: false }),
  })
  .strict();

export const ticketAnalysisSubmissionSuccessResponseSchema = apiSuccessResponseSchema(
  ticketAnalysisSubmissionSchema,
);

export const ticketAnalysisReplyStatusSchema = z.enum([
  'not_started',
  'processing',
  'ready',
  'insufficient_knowledge',
  'failed',
]);

const ticketAnalysisBasicSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }).strict(),
  z.object({ status: z.literal('processing') }).strict(),
  z
    .object({
      status: z.literal('completed'),
      category: ticketCategorySchema,
      priority: ticketPrioritySchema,
      summary: z.string().min(1),
      completedAt: z.iso.datetime({ offset: false }),
    })
    .strict(),
  z
    .object({
      status: z.literal('failed'),
      failureReason: ticketAnalysisFailureSchema,
    })
    .strict(),
]);

const ticketAnalysisReplySchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('not_started') }).strict(),
  z.object({ status: z.literal('processing') }).strict(),
  z
    .object({
      status: z.literal('ready'),
      suggestedReply: z.string().min(1),
    })
    .strict(),
  z.object({ status: z.literal('insufficient_knowledge') }).strict(),
  z
    .object({
      status: z.literal('failed'),
      failureReason: ticketAnalysisFailureSchema,
    })
    .strict(),
]);

export const staffTicketAnalysisSchema = z
  .object({
    submissionId: z.uuid(),
    status: ticketAnalysisStatusSchema,
    createdAt: z.iso.datetime({ offset: false }),
    startedAt: z.iso.datetime({ offset: false }).nullable(),
    finishedAt: z.iso.datetime({ offset: false }).nullable(),
    basic: ticketAnalysisBasicSchema,
    reply: ticketAnalysisReplySchema,
  })
  .strict();

const customerTicketDetailSchema = z
  .object({
    viewerRole: z.literal('customer'),
    ticket: customerTicketSchema,
    events: z.array(customerTicketEventSchema),
  })
  .strict();

const staffTicketDetailSchema = z.object({
  viewerRole: z.enum(['agent', 'admin']),
  ticket: staffTicketSchema,
  analysis: staffTicketAnalysisSchema.nullable(),
  events: z.array(ticketDetailEventSchema),
});

export const ticketDetailSchema = z.discriminatedUnion('viewerRole', [
  customerTicketDetailSchema,
  staffTicketDetailSchema,
]);

export const ticketDetailSuccessResponseSchema = apiSuccessResponseSchema(ticketDetailSchema);

export const ticketMessageCursorSchema = z
  .object({
    createdAt: z.iso.datetime({ offset: false }),
    id: z.uuid(),
  })
  .strict();

const ticketMessageLimitSchema = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .transform((value) => Number(value ?? '50'))
  .pipe(z.number().int().min(1).max(50));

export const ticketMessagesQuerySchema = z
  .object({
    limit: ticketMessageLimitSchema,
    beforeCreatedAt: z.iso.datetime({ offset: false }).optional(),
    beforeId: z.uuid().optional(),
  })
  .strict()
  .superRefine((query, context) => {
    if (Boolean(query.beforeCreatedAt) !== Boolean(query.beforeId)) {
      context.addIssue({
        code: 'custom',
        message: 'Both cursor values must be provided together',
        path: ['beforeId'],
      });
    }
  });

const ticketMessagePageSchema = z
  .object({
    hasOlder: z.boolean(),
    nextCursor: ticketMessageCursorSchema.nullable(),
  })
  .strict();

const customerTicketMessageSchema = z
  .object({
    id: z.uuid(),
    authorName: z.string(),
    authorRole: userRoleSchema,
    body: z.string(),
    createdAt: z.iso.datetime({ offset: false }),
  })
  .strict();

const staffTicketMessageSchema = customerTicketMessageSchema
  .extend({ visibility: z.enum(['public', 'internal']) })
  .strict();

export const ticketMessagesSchema = z.discriminatedUnion('viewerRole', [
  z
    .object({
      viewerRole: z.literal('customer'),
      messages: z.array(customerTicketMessageSchema),
      page: ticketMessagePageSchema,
    })
    .strict(),
  z
    .object({
      viewerRole: z.enum(['agent', 'admin']),
      messages: z.array(staffTicketMessageSchema),
      page: ticketMessagePageSchema,
    })
    .strict(),
]);

export const ticketMessagesSuccessResponseSchema = apiSuccessResponseSchema(ticketMessagesSchema);

export const ticketPublicReplySchema = z
  .object({
    id: z.uuid(),
    authorName: z.string(),
    authorRole: userRoleSchema,
    body: z.string(),
    createdAt: z.iso.datetime({ offset: false }),
    status: ticketStatusSchema,
    updatedAt: z.iso.datetime({ offset: false }),
  })
  .strict();

export const createPublicReplyRequestSchema = z
  .object({ body: z.string().trim().min(2).max(4000) })
  .strict();

export const createPublicReplyWithStatusRequestSchema = createPublicReplyRequestSchema
  .extend({ intent: z.enum(['waiting_customer', 'resolved']) })
  .strict();

export const publicReplyOperationRequestSchema = z.union([
  createPublicReplyRequestSchema,
  createPublicReplyWithStatusRequestSchema,
]);

export const createTicketStatusChangeRequestSchema = z
  .object({ status: z.literal('in_progress') })
  .strict();

export const ticketStateChangeSchema = z
  .object({
    id: z.uuid(),
    previousStatus: ticketStatusSchema,
    status: ticketStatusSchema,
    updatedAt: z.iso.datetime({ offset: false }),
  })
  .strict();

export const ticketStateChangeSuccessResponseSchema =
  apiSuccessResponseSchema(ticketStateChangeSchema);

export const ticketPublicReplySuccessResponseSchema =
  apiSuccessResponseSchema(ticketPublicReplySchema);

export const createInternalNoteRequestSchema = z
  .object({ body: z.string().trim().min(2).max(4000) })
  .strict();

export const ticketInternalNoteSchema = z
  .object({
    id: z.uuid(),
    authorName: z.string(),
    authorRole: z.enum(['agent', 'admin']),
    body: z.string(),
    visibility: z.literal('internal'),
    createdAt: z.iso.datetime({ offset: false }),
  })
  .strict();

export const ticketInternalNoteSuccessResponseSchema =
  apiSuccessResponseSchema(ticketInternalNoteSchema);

const ticketListPageQuerySchema = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .transform((value) => Number(value ?? '1'))
  .pipe(z.number().int().min(1));
const ticketListPageSizeQuerySchema = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .transform((value) => Number(value ?? '10'))
  .pipe(z.number().int().min(1).max(50));
const ticketListSearchQuerySchema = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((value) => value || undefined)
  .describe('Case-insensitive substring match on the ticket number or subject.');
const ticketListAssigneeQuerySchema = z
  .string()
  .min(1)
  .max(128)
  .optional()
  .describe('Admin-only current assignee ID, or `unassigned`.');

export const ticketListQuerySchema = z
  .object({
    page: ticketListPageQuerySchema,
    pageSize: ticketListPageSizeQuerySchema,
    status: ticketStatusSchema.optional(),
    category: ticketCategorySchema.optional(),
    priority: ticketPrioritySchema.optional(),
    assigneeId: ticketListAssigneeQuerySchema,
    search: ticketListSearchQuerySchema,
  })
  .strict();

const ticketListCountsSchema = z.object({
  all: z.number().int().nonnegative(),
  byStatus: z.object({
    open: z.number().int().nonnegative(),
    in_progress: z.number().int().nonnegative(),
    waiting_customer: z.number().int().nonnegative(),
    resolved: z.number().int().nonnegative(),
    closed: z.number().int().nonnegative(),
  }),
});

const ticketListPaginationSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().min(1).max(50),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

const customerTicketListItemSchema = z
  .object({
    id: z.uuid(),
    number: z.string().regex(/^SD-\d{4,}$/),
    subject: z.string(),
    status: ticketStatusSchema,
    createdAt: z.iso.datetime({ offset: false }),
    updatedAt: z.iso.datetime({ offset: false }),
    assigneeName: z.string().nullable(),
  })
  .strict();

const staffTicketListItemSchema = customerTicketListItemSchema
  .extend({
    category: ticketCategorySchema,
    priority: ticketPrioritySchema,
    customerName: z.string(),
    assigneeId: z.string().nullable(),
  })
  .strict();
const ticketListAssigneeOptionSchema = z
  .object({
    id: z.string().min(1),
    name: z.string(),
  })
  .strict();

export const ticketListSchema = z.discriminatedUnion('viewerRole', [
  z
    .object({
      viewerRole: z.literal('customer'),
      items: z.array(customerTicketListItemSchema),
      counts: ticketListCountsSchema,
      pagination: ticketListPaginationSchema,
    })
    .strict(),
  z
    .object({
      viewerRole: z.literal('agent'),
      items: z.array(staffTicketListItemSchema),
      counts: ticketListCountsSchema,
      pagination: ticketListPaginationSchema,
    })
    .strict(),
  z
    .object({
      viewerRole: z.literal('admin'),
      items: z.array(staffTicketListItemSchema),
      assigneeOptions: z.array(ticketListAssigneeOptionSchema),
      counts: ticketListCountsSchema,
      pagination: ticketListPaginationSchema,
    })
    .strict(),
]);

export const ticketListSuccessResponseSchema = apiSuccessResponseSchema(ticketListSchema);

const supportOverviewCountsSchema = z
  .object({
    open: z.number().int().nonnegative(),
    in_progress: z.number().int().nonnegative(),
    waiting_customer: z.number().int().nonnegative(),
    resolved: z.number().int().nonnegative(),
  })
  .strict();

const supportOverviewTicketSchema = z
  .object({
    id: z.uuid(),
    number: z.string().regex(/^SD-\d{4,}$/),
    subject: z.string(),
    customerName: z.string(),
    status: ticketStatusSchema,
    priority: ticketPrioritySchema,
    updatedAt: z.iso.datetime({ offset: false }),
  })
  .strict();

export const supportOverviewSchema = z.discriminatedUnion('viewerRole', [
  z
    .object({
      viewerRole: z.literal('agent'),
      counts: supportOverviewCountsSchema,
      recentTickets: z.array(supportOverviewTicketSchema).max(5),
      highPriorityTickets: z.array(supportOverviewTicketSchema).max(5),
    })
    .strict(),
  z
    .object({
      viewerRole: z.literal('admin'),
      counts: supportOverviewCountsSchema,
      unassignedCount: z.number().int().nonnegative(),
      unassignedTickets: z.array(supportOverviewTicketSchema).max(5),
    })
    .strict(),
]);

export const supportOverviewSuccessResponseSchema = apiSuccessResponseSchema(supportOverviewSchema);

export type ApiHealthQuery = z.infer<typeof apiHealthQuerySchema>;
export type ApiHealthResponse = z.infer<typeof apiHealthResponseSchema>;
export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;
export type ApiResponseMeta = z.infer<typeof apiResponseMetaSchema>;
export type ApiValidationIssue = z.infer<typeof apiValidationIssueSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
export type ApiSuccessResponse<T> = z.infer<
  ReturnType<typeof apiSuccessResponseSchema<z.ZodType<T>>>
>;
export type ApiHealthSuccessResponse = z.infer<typeof apiHealthSuccessResponseSchema>;
export type UserRole = z.infer<typeof userRoleSchema>;
export type UserStatus = z.infer<typeof userStatusSchema>;
export type CurrentUser = z.infer<typeof currentUserSchema>;
export type CurrentUserResponse = z.infer<typeof currentUserResponseSchema>;
export type CurrentUserSuccessResponse = z.infer<typeof currentUserSuccessResponseSchema>;
export type TicketStatus = z.infer<typeof ticketStatusSchema>;
export type TicketCategory = z.infer<typeof ticketCategorySchema>;
export type TicketPriority = z.infer<typeof ticketPrioritySchema>;
export type CreateTicketRequest = z.infer<typeof createTicketRequestSchema>;
export type TicketIdParams = z.infer<typeof ticketIdParamsSchema>;
export type TicketAssignableAgents = z.infer<typeof ticketAssignableAgentsSchema>;
export type TicketAssigneeUpdateRequest = z.infer<typeof ticketAssigneeUpdateRequestSchema>;
export type TicketAssigneeUpdate = z.infer<typeof ticketAssigneeUpdateSchema>;
export type TicketAssigneeUpdateSuccessResponse = z.infer<
  typeof ticketAssigneeUpdateSuccessResponseSchema
>;
export type TicketFieldsUpdateRequest = z.infer<typeof ticketFieldsUpdateRequestSchema>;
export type TicketFieldsUpdate = z.infer<typeof ticketFieldsUpdateSchema>;
export type TicketFieldsUpdateSuccessResponse = z.infer<
  typeof ticketFieldsUpdateSuccessResponseSchema
>;
export type TicketCreated = z.infer<typeof ticketCreatedSchema>;
export type TicketCreateSuccessResponse = z.infer<typeof ticketCreateSuccessResponseSchema>;
export type TicketDetail = z.infer<typeof ticketDetailSchema>;
export type TicketAnalysisStatus = z.infer<typeof ticketAnalysisStatusSchema>;
export type TicketAnalysisFailure = z.infer<typeof ticketAnalysisFailureSchema>;
export type TicketAnalysisReplyStatus = z.infer<typeof ticketAnalysisReplyStatusSchema>;
export type StaffTicketAnalysis = z.infer<typeof staffTicketAnalysisSchema>;
export type TicketAnalysisSubmission = z.infer<typeof ticketAnalysisSubmissionSchema>;
export type TicketAnalysisSubmissionSuccessResponse = z.infer<
  typeof ticketAnalysisSubmissionSuccessResponseSchema
>;
export type TicketDetailSuccessResponse = z.infer<typeof ticketDetailSuccessResponseSchema>;
export type TicketMessageCursor = z.infer<typeof ticketMessageCursorSchema>;
export type TicketMessagesQuery = z.infer<typeof ticketMessagesQuerySchema>;
export type TicketMessagesQueryInput = z.input<typeof ticketMessagesQuerySchema>;
export type TicketMessages = z.infer<typeof ticketMessagesSchema>;
export type TicketMessagesSuccessResponse = z.infer<typeof ticketMessagesSuccessResponseSchema>;
export type CreatePublicReplyRequest = z.infer<typeof createPublicReplyRequestSchema>;
export type CreatePublicReplyWithStatusRequest = z.infer<
  typeof createPublicReplyWithStatusRequestSchema
>;
export type PublicReplyOperationRequest = z.infer<typeof publicReplyOperationRequestSchema>;
export type CreateTicketStatusChangeRequest = z.infer<typeof createTicketStatusChangeRequestSchema>;
export type TicketStateChange = z.infer<typeof ticketStateChangeSchema>;
export type TicketStateChangeSuccessResponse = z.infer<
  typeof ticketStateChangeSuccessResponseSchema
>;
export type TicketPublicReply = z.infer<typeof ticketPublicReplySchema>;
export type CreateInternalNoteRequest = z.infer<typeof createInternalNoteRequestSchema>;
export type TicketInternalNote = z.infer<typeof ticketInternalNoteSchema>;
export type TicketInternalNoteSuccessResponse = z.infer<
  typeof ticketInternalNoteSuccessResponseSchema
>;
export type TicketPublicReplySuccessResponse = z.infer<
  typeof ticketPublicReplySuccessResponseSchema
>;
export type TicketListQuery = z.infer<typeof ticketListQuerySchema>;
export type TicketListQueryInput = z.input<typeof ticketListQuerySchema>;
export type TicketList = z.infer<typeof ticketListSchema>;
export type TicketListSuccessResponse = z.infer<typeof ticketListSuccessResponseSchema>;
export type SupportOverview = z.infer<typeof supportOverviewSchema>;
export type SupportOverviewSuccessResponse = z.infer<typeof supportOverviewSuccessResponseSchema>;
