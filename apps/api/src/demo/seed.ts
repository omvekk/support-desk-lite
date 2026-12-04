import { createHmac } from 'node:crypto';
import type {
  TicketAnalysisFailure,
  TicketAnalysisReplyStatus,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  UserRole,
} from '@repo/contracts';
import {
  account,
  type DatabaseClient,
  providerConfiguration,
  ticket,
  ticketAnalysis,
  ticketEvent,
  ticketMessage,
  user,
} from '@repo/db';
import { hashPassword } from 'better-auth/crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { createDemoAnalysisProviderConfiguration } from './demo-analysis-provider-fixture.js';
import { demoFixtureUuid, demoTicketFixtureKeys } from './demo-fixture-ids.js';
import { type DemoKnowledgeSeedOptions, seedDemoKnowledge } from './seed-knowledge.js';

type DemoIdentity = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  password: string;
  disabled?: boolean;
};

const displayedAccounts: DemoIdentity[] = [
  {
    id: 'demo-admin',
    name: '苏芮',
    email: 'su.rui@supportdesk.example',
    role: 'admin',
    password: 'support-demo',
  },
  {
    id: 'demo-agent-chen',
    name: '陈牧',
    email: 'chen.mu@supportdesk.example',
    role: 'agent',
    password: 'support-demo',
  },
  {
    id: 'demo-agent-xu',
    name: '许知远',
    email: 'xu.zhiyuan@supportdesk.example',
    role: 'agent',
    password: 'support-demo',
  },
  {
    id: 'demo-customer-lin',
    name: '林知夏',
    email: 'lin.zhixia@northwind.example',
    role: 'customer',
    password: 'support-demo',
  },
  {
    id: 'demo-customer-bob',
    name: 'Bob Harper',
    email: 'bob.harper@northwind.example',
    role: 'customer',
    password: 'support-demo',
  },
];

type DemoTicketFixture = {
  key: string;
  customerEmail: string;
  assigneeEmail: string | null;
  subject: string;
  description: string;
  status: TicketStatus;
  category: TicketCategory;
  priority: TicketPriority;
  agentReply: string | null;
  internalNote?: string;
  analysisReplyStatus?: TicketAnalysisReplyStatus;
  analysisSummary?: string;
  analysisSuggestedReply?: string | null;
  analysisReplyFailureReason?: TicketAnalysisFailure | null;
};

const demoTicketFixtures: readonly DemoTicketFixture[] = [
  {
    key: 'invitation-delivery',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: 'chen.mu@supportdesk.example',
    subject: '成员邀请邮件一直进入垃圾箱',
    description: '我们邀请新同事加入团队时，邀请邮件经常进入垃圾箱。请问如何改善投递？',
    status: 'open',
    category: 'account',
    priority: 'low',
    agentReply: null,
    analysisReplyStatus: 'not_started',
    analysisSuggestedReply: null,
  },
  {
    key: 'csv-encoding',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: 'chen.mu@supportdesk.example',
    subject: 'CSV 导出后中文列名显示乱码',
    description: '从活动报表导出 CSV 后，Excel 里的中文列名显示为乱码，UTF-8 工具中看起来正常。',
    status: 'in_progress',
    category: 'usage',
    priority: 'medium',
    agentReply: '我正在确认导出文件的编码与 Excel 兼容方式。',
    internalNote: '复现时记录原始响应头；不要把客户数据附加到备注。',
    analysisSuggestedReply:
      '根据演示知识库，UTF-8 CSV 导出可启用 BOM 以改善 Excel 中文列名显示，并记录筛选条件便于进一步排查。',
  },
  {
    key: 'webhook-duplicates',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: 'xu.zhiyuan@supportdesk.example',
    subject: '测试环境偶尔收到重复的 webhook',
    description: '最近几次测试中，相同事件会收到两次 webhook。生产环境目前没有观察到。',
    status: 'waiting_customer',
    category: 'technical',
    priority: 'high',
    agentReply: '请提供一组重复请求的 event ID 和大致时间，我们会继续核对投递记录。',
    internalNote: '检查重试头和 event ID；内部备注不会显示给 Customer。',
  },
  {
    key: 'invoice-address',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: 'xu.zhiyuan@supportdesk.example',
    subject: '如何更新下个月账单上的公司地址？',
    description: '公司刚刚搬迁，希望在下一张发票生成前更新账单地址。',
    status: 'resolved',
    category: 'billing',
    priority: 'medium',
    agentReply: '地址已更新到账单资料中，下一张发票会使用新地址。',
  },
  {
    key: 'report-copy',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: 'chen.mu@supportdesk.example',
    subject: '可以把旧项目的报表复制到新项目吗？',
    description: '我们开始使用新项目，希望复用旧项目中保存的月度报表设置。',
    status: 'closed',
    category: 'feature',
    priority: 'low',
    agentReply: '已说明可复制报表筛选条件的步骤，客户确认问题已解决。',
  },
  {
    key: 'workspace-export',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: null,
    subject: '导出的活动文件没有包含最后一列',
    description: '下载活动文件后发现最后一列为空白。这个问题从上周开始出现。',
    status: 'open',
    category: 'other',
    priority: 'high',
    agentReply: null,
    analysisReplyStatus: 'insufficient_knowledge',
    analysisSuggestedReply: null,
  },
  {
    key: 'recovery-email',
    customerEmail: 'isolation.customer@northwind.example',
    assigneeEmail: null,
    subject: '旧邮箱无法收到登录验证码',
    description: '我无法再访问账号里的旧邮箱，登录验证码也无法送达。',
    status: 'in_progress',
    category: 'account',
    priority: 'high',
    agentReply: '我们会先核实账户信息，再协助更新登录邮箱。',
    analysisReplyStatus: 'failed',
    analysisSuggestedReply: null,
    analysisReplyFailureReason: 'provider_unavailable',
  },
  {
    key: 'webhook-retry-duplicates',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: 'chen.mu@supportdesk.example',
    subject: 'Webhook retries are delivering the same event twice',
    description:
      'Our staging receiver returns 503 while it restarts. The same payment.captured event then arrives a second time a few minutes later. Production has not shown this yet.',
    status: 'in_progress',
    category: 'technical',
    priority: 'high',
    agentReply:
      'I am comparing the two deliveries against their event IDs and will reply with what the delivery log shows.',
    internalNote:
      "Ask for both delivery timestamps and the event ID. Do not paste the customer's signing secret into this note.",
    analysisSummary:
      'The staging receiver is seeing the same payment event twice after it returns 503 during a restart.',
    analysisSuggestedReply:
      'A 5xx response schedules up to three webhook retries with exponential backoff. Compare the event ID and delivery time on both requests; a matching ID means the second call is a retry, not a new event.',
  },
  {
    key: 'invoice-pdf-timeout',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: 'xu.zhiyuan@supportdesk.example',
    subject: 'Monthly invoice PDF times out after the company rename',
    description:
      "Since we renamed the billing profile, downloading last month's invoice PDF spins for about a minute and then fails. The on-screen invoice still shows the old legal name.",
    status: 'resolved',
    category: 'billing',
    priority: 'medium',
    agentReply:
      "The billing profile now uses the new legal name, and I regenerated last month's PDF. Please download it once more from the invoices page.",
    internalNote:
      'Regenerated invoice inv_20418 after the profile rename. The old PDF cache was the source of the timeout.',
    analysisSummary:
      'Invoice PDF downloads started failing after the billing profile was renamed, and the on-screen invoice still showed the previous legal name.',
    analysisSuggestedReply:
      'Open Billing, confirm the legal name on the billing profile, then download the invoice again. If the PDF still times out, send the invoice number and the approximate time of the failed download.',
  },
  {
    key: 'sso-metadata-refresh',
    customerEmail: 'lin.zhixia@northwind.example',
    assigneeEmail: null,
    subject: 'SSO sign-in fails until the metadata URL is refreshed',
    description:
      'New teammates can sign in with SSO only after an admin refreshes the identity provider metadata URL. The error on the login page says the metadata document could not be read.',
    status: 'open',
    category: 'account',
    priority: 'low',
    agentReply: null,
    internalNote:
      'Visible to staff only. Check whether the metadata URL returns application/samlmetadata+xml before assigning this ticket.',
    analysisSummary:
      'SSO sign-in for new teammates fails until an admin refreshes the identity provider metadata URL.',
    analysisSuggestedReply:
      'Thanks for the report. An admin will check that the metadata URL is reachable and returns a SAML metadata document, then follow up on this ticket.',
  },
  {
    key: 'api-key-rotation-notice',
    customerEmail: 'bob.harper@northwind.example',
    assigneeEmail: null,
    subject: 'The billing contact missed the API key rotation notice',
    description:
      'The rotation notice for our production API key went to an old billing alias. The key still works, but the next notice should reach the billing contact on this account.',
    status: 'open',
    category: 'account',
    priority: 'medium',
    agentReply:
      'I updated the billing contact on the account. The next rotation notice will go to this address.',
    analysisSummary:
      'The API key rotation notice went to an outdated billing alias, so the current billing contact did not receive it.',
    analysisSuggestedReply:
      'Confirm the billing contact on this account, then send the next API key rotation notice to that address.',
  },
];

for (const fixture of demoTicketFixtures) {
  if (!demoTicketFixtureKeys.includes(fixture.key as (typeof demoTicketFixtureKeys)[number])) {
    throw new Error(`Demo seed fixture ${fixture.key} is missing from demoTicketFixtureKeys.`);
  }
}

const statusTransitions: Record<TicketStatus, readonly (readonly [TicketStatus, TicketStatus])[]> =
  {
    open: [],
    in_progress: [['open', 'in_progress']],
    waiting_customer: [
      ['open', 'in_progress'],
      ['in_progress', 'waiting_customer'],
    ],
    resolved: [
      ['open', 'in_progress'],
      ['in_progress', 'resolved'],
    ],
    closed: [
      ['open', 'in_progress'],
      ['in_progress', 'resolved'],
      ['resolved', 'closed'],
    ],
  };

function privateCustomerPassword(secret: string): string {
  return createHmac('sha256', secret)
    .update('support-desk-lite/private-customer/credential/v1')
    .digest('base64url');
}

function privateDisabledAgentPassword(secret: string): string {
  return createHmac('sha256', secret)
    .update('support-desk-lite/private-agent/credential/v1')
    .digest('base64url');
}

function demoIdentities(secret: string): DemoIdentity[] {
  return [
    ...displayedAccounts,
    {
      id: 'demo-customer-isolation',
      name: '周予安',
      email: 'isolation.customer@northwind.example',
      role: 'customer',
      password: privateCustomerPassword(secret),
    },
    {
      id: 'demo-agent-disabled',
      name: '沈知遥',
      email: 'demo.disabled-agent@supportdesk.example',
      role: 'agent',
      password: privateDisabledAgentPassword(secret),
      disabled: true,
    },
  ];
}

export async function seedDemoAccounts(
  database: DatabaseClient['db'],
  authSecret: string,
): Promise<void> {
  const identities = demoIdentities(authSecret);

  await database.transaction(async (transaction) => {
    for (const identity of identities) {
      const [existingUser] = await transaction
        .select({ id: user.id, name: user.name, role: user.role, banned: user.banned })
        .from(user)
        .where(eq(user.email, identity.email))
        .limit(1);

      let userId = identity.id;
      if (existingUser) {
        userId = existingUser.id;
        if (
          existingUser.name !== identity.name ||
          existingUser.role !== identity.role ||
          (identity.disabled && !existingUser.banned)
        ) {
          await transaction
            .update(user)
            .set({
              name: identity.name,
              role: identity.role,
              ...(identity.disabled ? { banned: true } : {}),
              updatedAt: new Date(),
            })
            .where(eq(user.id, existingUser.id));
        }
      } else {
        const now = new Date();
        await transaction.insert(user).values({
          id: identity.id,
          name: identity.name,
          email: identity.email,
          role: identity.role,
          banned: identity.disabled ?? false,
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        });
      }

      const [credentialAccount] = await transaction
        .select({ id: account.id })
        .from(account)
        .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
        .limit(1);

      if (!credentialAccount) {
        const now = new Date();
        await transaction.insert(account).values({
          id: `${userId}-credential`,
          accountId: userId,
          providerId: 'credential',
          userId,
          password: await hashPassword(identity.password),
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  });
}

export async function seedDemoData(
  database: DatabaseClient['db'],
  authSecret: string,
  options: DemoKnowledgeSeedOptions = {},
): Promise<void> {
  await seedDemoAccounts(database, authSecret);

  await database
    .insert(providerConfiguration)
    .values(createDemoAnalysisProviderConfiguration(options.apiKeyCipher))
    .onConflictDoNothing();

  const identities = await database
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(
      inArray(user.email, [
        ...displayedAccounts.map((identity) => identity.email),
        'isolation.customer@northwind.example',
      ]),
    );
  const userIdsByEmail = new Map(identities.map((identity) => [identity.email, identity.id]));

  function requireUserId(email: string): string {
    const id = userIdsByEmail.get(email);
    if (!id) throw new Error('Demo account was not available after seeding.');
    return id;
  }

  const rows = demoTicketFixtures.map((fixture, index) => {
    const ticketId = demoFixtureUuid(`ticket/${fixture.key}`);
    const customerId = requireUserId(fixture.customerEmail);
    const assigneeId = fixture.assigneeEmail ? requireUserId(fixture.assigneeEmail) : null;
    const createdAt = new Date(Date.UTC(2026, 9, 20 + index, 9, 0));
    const initialMessageAt = new Date(createdAt.getTime() + 60 * 1000);
    const replyAt = new Date(createdAt.getTime() + 60 * 60 * 1000);
    const noteAt = new Date(createdAt.getTime() + 2 * 60 * 60 * 1000);
    const assignedAt = new Date(createdAt.getTime() + 2 * 60 * 1000);
    const transitions = statusTransitions[fixture.status].map(
      ([previousValue, newValue], step) => ({
        id: demoFixtureUuid(`event/${fixture.key}/state/${step}`),
        ticketId,
        type: 'status_changed' as const,
        actorUserId:
          newValue === 'closed'
            ? customerId
            : (assigneeId ?? requireUserId('su.rui@supportdesk.example')),
        previousValue,
        newValue,
        createdAt: new Date(createdAt.getTime() + (3 * 60 + step) * 60 * 1000),
      }),
    );
    const customerActivity = [
      initialMessageAt,
      ...(fixture.agentReply ? [replyAt] : []),
      ...transitions.map((event) => event.createdAt),
    ];
    const supportActivity = [
      ...customerActivity,
      ...(assigneeId ? [assignedAt] : []),
      ...(fixture.internalNote ? [noteAt] : []),
      ...transitions.map((event) => event.createdAt),
    ];
    const customerUpdatedAt = new Date(
      Math.max(createdAt.getTime(), ...customerActivity.map((value) => value.getTime())),
    );
    const supportUpdatedAt = new Date(
      Math.max(createdAt.getTime(), ...supportActivity.map((value) => value.getTime())),
    );

    return {
      ticket: {
        id: ticketId,
        customerId,
        assigneeId,
        subject: fixture.subject,
        status: fixture.status,
        category: fixture.category,
        priority: fixture.priority,
        categoryManuallyConfirmed: false,
        priorityManuallyConfirmed: false,
        createdAt,
        customerUpdatedAt,
        supportUpdatedAt,
      },
      messages: [
        {
          id: demoFixtureUuid(`message/${fixture.key}/original`),
          ticketId,
          authorId: customerId,
          visibility: 'public' as const,
          body: fixture.description,
          createdAt: initialMessageAt,
        },
        ...(fixture.agentReply
          ? [
              {
                id: demoFixtureUuid(`message/${fixture.key}/reply`),
                ticketId,
                authorId: assigneeId ?? requireUserId('su.rui@supportdesk.example'),
                visibility: 'public' as const,
                body: fixture.agentReply,
                createdAt: replyAt,
              },
            ]
          : []),
        ...(fixture.internalNote
          ? [
              {
                id: demoFixtureUuid(`message/${fixture.key}/note`),
                ticketId,
                authorId: assigneeId ?? requireUserId('su.rui@supportdesk.example'),
                visibility: 'internal' as const,
                body: fixture.internalNote,
                createdAt: noteAt,
              },
            ]
          : []),
      ],
      events: [
        {
          id: demoFixtureUuid(`event/${fixture.key}/created`),
          ticketId,
          type: 'created' as const,
          actorUserId: customerId,
          createdAt,
        },
        ...(assigneeId
          ? [
              {
                id: demoFixtureUuid(`event/${fixture.key}/assigned`),
                ticketId,
                type: 'assigned' as const,
                actorUserId: null,
                previousValue: null,
                newValue: assigneeId,
                createdAt: assignedAt,
              },
            ]
          : []),
        ...transitions,
      ],
      analysis: {
        id: demoFixtureUuid(`analysis/${fixture.key}`),
        ticketId,
        status:
          fixture.analysisReplyStatus === 'failed' ? ('failed' as const) : ('completed' as const),
        category: fixture.category,
        priority: fixture.priority,
        summary: fixture.analysisSummary ?? `客户反馈：${fixture.description}`,
        suggestedReply:
          fixture.analysisSuggestedReply ??
          fixture.agentReply ??
          '感谢提供信息。客服团队会继续查看这个问题并及时回复。',
        failureReason: null,
        replyFailureReason: fixture.analysisReplyFailureReason ?? null,
        replyStatus: fixture.analysisReplyStatus ?? ('ready' as const),
        basicCompletedAt: replyAt,
        createdAt: initialMessageAt,
        startedAt: replyAt,
        finishedAt: new Date(createdAt.getTime() + 4 * 60 * 60 * 1000),
      },
    };
  });

  await database.transaction(async (transaction) => {
    await transaction
      .insert(ticket)
      .values(rows.map((row) => row.ticket))
      .onConflictDoNothing();
    await transaction
      .insert(ticketMessage)
      .values(rows.flatMap((row) => row.messages))
      .onConflictDoNothing();
    await transaction
      .insert(ticketEvent)
      .values(rows.flatMap((row) => row.events))
      .onConflictDoNothing();
    await transaction
      .insert(ticketAnalysis)
      .values(rows.map((row) => row.analysis))
      .onConflictDoNothing();
  });

  await seedDemoKnowledge(database, options);
}
