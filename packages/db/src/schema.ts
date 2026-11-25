import { sql } from 'drizzle-orm';
import {
  boolean,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';

export const ticketStatusEnum = pgEnum('ticket_status', [
  'open',
  'in_progress',
  'waiting_customer',
  'resolved',
  'closed',
]);
export const ticketCategoryEnum = pgEnum('ticket_category', [
  'account',
  'usage',
  'technical',
  'billing',
  'feature',
  'other',
]);
export const ticketPriorityEnum = pgEnum('ticket_priority', ['low', 'medium', 'high']);
export const ticketMessageVisibilityEnum = pgEnum('ticket_message_visibility', [
  'public',
  'internal',
]);
export const ticketEventTypeEnum = pgEnum('ticket_event_type', [
  'created',
  'assigned',
  'agent_disabled',
  'status_changed',
]);
export const ticketAnalysisStatusEnum = pgEnum('ticket_analysis_status', [
  'pending',
  'processing',
  'completed',
  'failed',
]);
export const ticketAnalysisFailureEnum = pgEnum('ticket_analysis_failure', [
  'provider_unavailable',
  'invalid_response',
  'timed_out',
]);
export const ticketAnalysisReplyStatusEnum = pgEnum('ticket_analysis_reply_status', [
  'not_started',
  'processing',
  'ready',
  'insufficient_knowledge',
  'failed',
]);

export const user = pgTable(
  'user',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    role: text('role').default('customer').notNull(),
    banned: boolean('banned').default(false).notNull(),
    banReason: text('ban_reason'),
    banExpires: timestamp('ban_expires'),
    emailVerified: boolean('email_verified').default(false).notNull(),
    image: text('image'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('user_email_lower_unique_idx').on(sql`lower(${table.email})`)],
);

export const userAccountStatus = sql<'active' | 'disabled'>`
  CASE WHEN ${user.banned} THEN 'disabled' ELSE 'active' END
`;

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    impersonatedBy: text('impersonated_by'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_user_id_idx').on(table.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('account_user_id_idx').on(table.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
);

export const ticket = pgTable(
  'ticket',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    number: serial('number').notNull().unique(),
    customerId: text('customer_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    assigneeId: text('assignee_id').references(() => user.id, { onDelete: 'set null' }),
    subject: text('subject').notNull(),
    status: ticketStatusEnum('status').default('open').notNull(),
    category: ticketCategoryEnum('category').default('other').notNull(),
    priority: ticketPriorityEnum('priority').default('medium').notNull(),
    categoryManuallyConfirmed: boolean('category_manually_confirmed').default(false).notNull(),
    priorityManuallyConfirmed: boolean('priority_manually_confirmed').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    customerUpdatedAt: timestamp('customer_updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    supportUpdatedAt: timestamp('support_updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('ticket_assignee_activity_idx').on(table.assigneeId, table.supportUpdatedAt, table.id),
    index('ticket_customer_id_idx').on(table.customerId),
    index('ticket_assignee_id_idx').on(table.assigneeId),
    index('ticket_customer_updated_at_idx').on(table.customerId, table.customerUpdatedAt, table.id),
    index('ticket_support_activity_idx').on(table.supportUpdatedAt, table.id),
  ],
);

export const ticketMessage = pgTable(
  'ticket_message',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => ticket.id, { onDelete: 'cascade' }),
    authorId: text('author_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    visibility: ticketMessageVisibilityEnum('visibility').notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ticket_message_ticket_created_idx').on(table.ticketId, table.createdAt)],
);

export const ticketEvent = pgTable(
  'ticket_event',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => ticket.id, { onDelete: 'cascade' }),
    type: ticketEventTypeEnum('type').notNull(),
    actorUserId: text('actor_user_id').references(() => user.id, { onDelete: 'set null' }),
    previousValue: text('previous_value'),
    newValue: text('new_value'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ticket_event_ticket_created_idx').on(table.ticketId, table.createdAt)],
);

export const ticketAnalysis = pgTable(
  'ticket_analysis',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => ticket.id, { onDelete: 'cascade' }),
    status: ticketAnalysisStatusEnum('status').default('pending').notNull(),
    category: ticketCategoryEnum('category'),
    priority: ticketPriorityEnum('priority'),
    summary: text('summary'),
    suggestedReply: text('suggested_reply'),
    failureReason: ticketAnalysisFailureEnum('failure_reason'),
    replyFailureReason: ticketAnalysisFailureEnum('reply_failure_reason'),
    replyStatus: ticketAnalysisReplyStatusEnum('reply_status').default('not_started').notNull(),
    basicCompletedAt: timestamp('basic_completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (table) => [index('ticket_analysis_ticket_created_idx').on(table.ticketId, table.createdAt)],
);

export const roundRobinState = pgTable('round_robin_state', {
  id: integer('id').primaryKey(),
  lastAgentId: text('last_agent_id'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const providerTypeEnum = pgEnum('provider_type', ['analysis', 'embedding']);

export const providerConfiguration = pgTable(
  'provider_configuration',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    providerType: providerTypeEnum('provider_type').notNull(),
    displayName: text('display_name').notNull(),
    baseUrl: text('base_url').notNull(),
    modelId: text('model_id').notNull(),
    // Versioned AES-256-GCM envelope. This column never contains a plaintext key.
    apiKeyEncrypted: text('api_key_encrypted').notNull(),
    // Embedding-only; analysis configurations always store false.
    requestDimensions: boolean('request_dimensions').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('provider_configuration_type_created_idx').on(
      table.providerType,
      table.createdAt,
      table.id,
    ),
    uniqueIndex('provider_configuration_type_id_idx').on(table.providerType, table.id),
  ],
);

/**
 * Immutable vector-space identity for one explicit Embedding activation. The
 * provenance snapshot keeps the model, Base URL, and dimensions option that
 * produced the vectors, without ever storing the API key.
 */
export const embeddingActivation = pgTable(
  'embedding_activation',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    providerConfigurationId: uuid('provider_configuration_id')
      .notNull()
      .references(() => providerConfiguration.id, { onDelete: 'restrict' }),
    modelId: text('model_id').notNull(),
    baseUrl: text('base_url').notNull(),
    requestDimensions: boolean('request_dimensions').notNull(),
    activatedAt: timestamp('activated_at', { withTimezone: true }).defaultNow().notNull(),
    supersededAt: timestamp('superseded_at', { withTimezone: true }),
  },
  (table) => [
    index('embedding_activation_configuration_idx').on(
      table.providerConfigurationId,
      table.activatedAt,
    ),
  ],
);

export const providerDefault = pgTable(
  'provider_default',
  {
    providerType: providerTypeEnum('provider_type').primaryKey(),
    providerConfigurationId: uuid('provider_configuration_id'),
    embeddingActivationId: uuid('embedding_activation_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.providerType, table.providerConfigurationId],
      foreignColumns: [providerConfiguration.providerType, providerConfiguration.id],
      name: 'provider_default_configuration_fk',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.embeddingActivationId],
      foreignColumns: [embeddingActivation.id],
      name: 'provider_default_embedding_activation_fk',
    }).onDelete('restrict'),
    index('provider_default_embedding_activation_idx').on(table.embeddingActivationId),
  ],
);

export const knowledgePublicationStateEnum = pgEnum('knowledge_publication_state', [
  'draft',
  'published',
  'archived',
]);

export const knowledgeVisibilityEnum = pgEnum('knowledge_visibility', ['public', 'internal']);

export const knowledgeIndexStateEnum = pgEnum('knowledge_index_state', [
  'pending',
  'processing',
  'available',
  'failed',
]);

export const knowledgeCategory = pgTable('knowledge_category', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const knowledgeArticle = pgTable(
  'knowledge_article',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publicationState: knowledgePublicationStateEnum('publication_state').default('draft').notNull(),
    draftTitle: text('draft_title').notNull(),
    draftBody: text('draft_body').notNull().default(''),
    draftCategoryId: uuid('draft_category_id')
      .notNull()
      .references(() => knowledgeCategory.id, { onDelete: 'restrict' }),
    draftVisibility: knowledgeVisibilityEnum('draft_visibility').default('public').notNull(),
    publishedTitle: text('published_title'),
    publishedBody: text('published_body'),
    publishedCategoryId: uuid('published_category_id').references(() => knowledgeCategory.id, {
      onDelete: 'restrict',
    }),
    publishedVisibility: knowledgeVisibilityEnum('published_visibility'),
    publishedRevision: integer('published_revision'),
    editVersion: integer('edit_version').default(1).notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    indexSubmissionId: uuid('index_submission_id'),
    indexActivationId: uuid('index_activation_id').references(() => embeddingActivation.id, {
      onDelete: 'restrict',
    }),
    indexState: knowledgeIndexStateEnum('index_state'),
    indexFailureReason: ticketAnalysisFailureEnum('index_failure_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('knowledge_article_draft_category_idx').on(table.draftCategoryId),
    index('knowledge_article_published_category_idx').on(table.publishedCategoryId),
    index('knowledge_article_publication_state_idx').on(
      table.publicationState,
      table.updatedAt,
      table.id,
    ),
    index('knowledge_article_index_submission_idx').on(table.indexSubmissionId),
    index('knowledge_article_activation_state_idx').on(table.indexActivationId, table.indexState),
  ],
);

export const knowledgeChunk = pgTable(
  'knowledge_chunk',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    articleId: uuid('article_id')
      .notNull()
      .references(() => knowledgeArticle.id, { onDelete: 'cascade' }),
    publishedRevision: integer('published_revision').notNull(),
    indexSubmissionId: uuid('index_submission_id').notNull(),
    // Legacy chunks keep NULL and stay permanently ineligible for retrieval.
    activationId: uuid('activation_id').references(() => embeddingActivation.id, {
      onDelete: 'restrict',
    }),
    ordinal: integer('ordinal').notNull(),
    sectionContext: text('section_context').notNull(),
    content: text('content').notNull(),
    embedding: vector('embedding', { dimensions: 1024 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('knowledge_chunk_article_revision_idx').on(table.articleId, table.publishedRevision),
    index('knowledge_chunk_submission_ordinal_idx').on(
      table.articleId,
      table.indexSubmissionId,
      table.ordinal,
    ),
    index('knowledge_chunk_activation_article_idx').on(table.activationId, table.articleId),
    index('knowledge_chunk_activation_submission_idx').on(
      table.activationId,
      table.articleId,
      table.indexSubmissionId,
    ),
  ],
);

export const authSchema = { user, session, account, verification };
