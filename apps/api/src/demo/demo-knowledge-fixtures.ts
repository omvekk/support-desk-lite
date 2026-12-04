import { demoFixtureUuid } from './demo-fixture-ids.js';

type DemoKnowledgePublicationState = 'draft' | 'published' | 'archived';
type DemoKnowledgeVisibility = 'public' | 'internal';
type DemoKnowledgeIndexState = 'pending' | 'processing' | 'available' | 'failed';

export const demoKnowledgeCategoryKeys = [
  'accounts',
  'reporting',
  'integrations',
  'billing',
] as const;

export type DemoKnowledgeCategoryKey = (typeof demoKnowledgeCategoryKeys)[number];

export const demoKnowledgeArticleKeys = [
  'csv-utf8-export',
  'webhook-retries',
  'billing-address',
  'invitation-deliverability',
  'internal-escalation-handoff',
  'workspace-export-wip',
  'legacy-report-migration',
  'public-reindex-pending',
  'webhook-retry-duplicate-delivery',
  'invoice-pdf-after-rename',
  'webhook-retry-operator-notes',
] as const;

export type DemoKnowledgeArticleKey = (typeof demoKnowledgeArticleKeys)[number];

export function demoKnowledgeCategoryId(key: DemoKnowledgeCategoryKey): string {
  return demoFixtureUuid(`knowledge/category/${key}`);
}

export function demoKnowledgeArticleId(key: DemoKnowledgeArticleKey): string {
  return demoFixtureUuid(`knowledge/article/${key}`);
}

export const demoEmbeddingProviderConfigurationId = demoFixtureUuid(
  'knowledge/embedding/provider-configuration',
);
export const demoEmbeddingActivationId = demoFixtureUuid('knowledge/embedding/activation');
export const demoEmbeddingModelId = 'demo-deterministic-embedding';
export const demoEmbeddingBaseUrl = 'https://embedding.demo.example/v1';
export const demoEmbeddingApiKey = 'demo-embedding-api-key';
/** Demo-only key used when the seed runs without deployment encryption material. */
export const demoEmbeddingEncryptionKeyBase64 = Buffer.alloc(32, 3).toString('base64');

export type DemoKnowledgeCategoryFixture = {
  key: DemoKnowledgeCategoryKey;
  name: string;
};

export type DemoKnowledgeArticleFixture = {
  key: DemoKnowledgeArticleKey;
  categoryKey: DemoKnowledgeCategoryKey;
  draftTitle: string;
  draftBody: string;
  draftVisibility: DemoKnowledgeVisibility;
  publicationState: DemoKnowledgePublicationState;
  publishedTitle?: string;
  publishedBody?: string;
  publishedVisibility?: DemoKnowledgeVisibility;
  publishedRevision?: number;
  indexState: DemoKnowledgeIndexState | null;
  indexFailureReason?: 'provider_unavailable' | 'timed_out' | 'invalid_response' | null;
  sections: readonly { sectionContext: string; content: string }[];
};

export const demoKnowledgeCategoryFixtures: readonly DemoKnowledgeCategoryFixture[] = [
  { key: 'accounts', name: '演示 · 账户与邀请' },
  { key: 'reporting', name: '演示 · 报表与导出' },
  { key: 'integrations', name: '演示 · 集成与 Webhook' },
  { key: 'billing', name: '演示 · 账单资料' },
];

export const demoKnowledgeArticleFixtures: readonly DemoKnowledgeArticleFixture[] = [
  {
    key: 'csv-utf8-export',
    categoryKey: 'reporting',
    draftTitle: 'CSV 导出与 Excel 中文列名',
    draftBody:
      '## 编码\n\n导出 UTF-8 CSV 时包含 BOM，可在 Excel 中正确显示中文列名。\n\n## 复现\n\n若仍出现乱码，请记录导出时间和筛选条件并提供给客服。',
    draftVisibility: 'public',
    publicationState: 'published',
    publishedTitle: 'CSV 导出与 Excel 中文列名',
    publishedBody:
      '## 编码\n\n导出 UTF-8 CSV 时包含 BOM，可在 Excel 中正确显示中文列名。\n\n## 复现\n\n若仍出现乱码，请记录导出时间和筛选条件并提供给客服。',
    publishedVisibility: 'public',
    publishedRevision: 1,
    indexState: 'available',
    sections: [
      {
        sectionContext: '报表与导出',
        content:
          '导出 UTF-8 CSV 时启用 BOM，可帮助 Excel 识别中文列名。若导出工具已显示正常而 Excel 乱码，可在 Excel 中使用“自文本”导入并选择 UTF-8。',
      },
    ],
  },
  {
    key: 'webhook-retries',
    categoryKey: 'integrations',
    draftTitle: 'Webhook 重试策略',
    draftBody:
      '## 投递\n\n接收端返回 5xx 时最多重试 3 次，并带有指数退避。\n\n## 排错\n\n重复事件请比对 event ID 与投递时间。',
    draftVisibility: 'public',
    publicationState: 'published',
    publishedTitle: 'Webhook 重试策略',
    publishedBody:
      '## 投递\n\n接收端返回 5xx 时最多重试 3 次，并带有指数退避。\n\n## 排错\n\n重复事件请比对 event ID 与投递时间。',
    publishedVisibility: 'public',
    publishedRevision: 1,
    indexState: 'available',
    sections: [
      {
        sectionContext: '集成与 Webhook',
        content:
          '测试或生产环境在接收端短暂 5xx 时，平台会自动重试 Webhook 投递，最多 3 次，并记录每次尝试时间。请保存 event ID 用于核对是否重复接收。',
      },
    ],
  },
  {
    key: 'billing-address',
    categoryKey: 'billing',
    draftTitle: '更新账单公司地址',
    draftBody:
      '## 账期\n\n在下一张发票生成前，管理员可在账单资料中更新公司地址。\n\n## 验证\n\n更新后预览下一张发票抬头是否与登记信息一致。',
    draftVisibility: 'public',
    publicationState: 'published',
    publishedTitle: '更新账单公司地址',
    publishedBody:
      '## 账期\n\n在下一张发票生成前，管理员可在账单资料中更新公司地址。\n\n## 验证\n\n更新后预览下一张发票抬头是否与登记信息一致。',
    publishedVisibility: 'public',
    publishedRevision: 1,
    indexState: 'available',
    sections: [
      {
        sectionContext: '账单资料',
        content:
          '公司搬迁时，请在下一账期开始前更新账单地址。客服确认后，新生成的发票会使用更新后的抬头与地址。',
      },
    ],
  },
  {
    key: 'invitation-deliverability',
    categoryKey: 'accounts',
    draftTitle: '成员邀请邮件送达',
    draftBody:
      '## 邮箱策略\n\n邀请信可能被标记为批量邮件。\n\n## 索引\n\n此条目演示索引失败时的展示状态。',
    draftVisibility: 'public',
    publicationState: 'published',
    publishedTitle: '成员邀请邮件送达',
    publishedBody:
      '## 邮箱策略\n\n邀请信可能被标记为批量邮件。\n\n## 索引\n\n此条目演示索引失败时的展示状态。',
    publishedVisibility: 'public',
    publishedRevision: 1,
    indexState: 'failed',
    indexFailureReason: 'provider_unavailable',
    sections: [],
  },
  {
    key: 'internal-escalation-handoff',
    categoryKey: 'integrations',
    draftTitle: '内部升级交接要点',
    draftBody: '仅供坐席内部查阅的 Webhook 排错清单。',
    draftVisibility: 'internal',
    publicationState: 'published',
    publishedTitle: '内部升级交接要点',
    publishedBody: '仅供坐席内部查阅的 Webhook 排错清单。',
    publishedVisibility: 'internal',
    publishedRevision: 1,
    indexState: null,
    sections: [],
  },
  {
    key: 'workspace-export-wip',
    categoryKey: 'reporting',
    draftTitle: '活动导出列缺失（草稿）',
    draftBody: '正在整理的演示草稿：活动文件缺少最后一列的排查步骤。',
    draftVisibility: 'public',
    publicationState: 'draft',
    indexState: null,
    sections: [],
  },
  {
    key: 'legacy-report-migration',
    categoryKey: 'reporting',
    draftTitle: '复制旧项目报表设置',
    draftBody: '归档条目，仅供管理端查看历史发布信息。',
    draftVisibility: 'public',
    publicationState: 'archived',
    publishedTitle: '复制旧项目报表设置',
    publishedBody: '归档条目，仅供管理端查看历史发布信息。',
    publishedVisibility: 'public',
    publishedRevision: 2,
    indexState: null,
    sections: [],
  },
  {
    key: 'public-reindex-pending',
    categoryKey: 'accounts',
    draftTitle: '恢复邮箱与验证码',
    draftBody:
      '## 说明\n\n演示等待索引中的公开条目。\n\n## 内容\n\n旧邮箱不可用时，请准备账户核实信息。',
    draftVisibility: 'public',
    publicationState: 'published',
    publishedTitle: '恢复邮箱与验证码',
    publishedBody:
      '## 说明\n\n演示等待索引中的公开条目。\n\n## 内容\n\n旧邮箱不可用时，请准备账户核实信息。',
    publishedVisibility: 'public',
    publishedRevision: 1,
    indexState: 'pending',
    sections: [],
  },
  {
    key: 'webhook-retry-duplicate-delivery',
    categoryKey: 'integrations',
    draftTitle: 'Webhook retries and duplicate delivery',
    draftBody:
      '## Delivery\n\nWhen the receiver returns a 5xx status, the platform retries the webhook up to three times with exponential backoff.\n\n## Duplicates\n\nA second request with the same event ID is a retry of that event, not a new business event. Compare the event ID and the two delivery times before treating it as a duplicate charge or notification.',
    draftVisibility: 'public',
    publicationState: 'published',
    publishedTitle: 'Webhook retries and duplicate delivery',
    publishedBody:
      '## Delivery\n\nWhen the receiver returns a 5xx status, the platform retries the webhook up to three times with exponential backoff.\n\n## Duplicates\n\nA second request with the same event ID is a retry of that event, not a new business event. Compare the event ID and the two delivery times before treating it as a duplicate charge or notification.',
    publishedVisibility: 'public',
    publishedRevision: 1,
    indexState: 'available',
    sections: [
      {
        sectionContext: 'Integrations and webhooks',
        content:
          'When a receiver returns 5xx, the platform retries the webhook up to three times with exponential backoff. A repeated request with the same event ID is a retry, not a second business event. Compare the event ID and the delivery timestamps before treating it as a duplicate charge or notification.',
      },
    ],
  },
  {
    key: 'invoice-pdf-after-rename',
    categoryKey: 'billing',
    draftTitle: 'Invoice PDFs after a billing profile rename',
    draftBody:
      '## Profile\n\nAfter a billing profile rename, the on-screen invoice can still show the previous legal name until the profile is saved.\n\n## PDF\n\nDownload the invoice again after the profile update. If the PDF times out, record the invoice number and the time of the failed download for support.',
    draftVisibility: 'public',
    publicationState: 'published',
    publishedTitle: 'Invoice PDFs after a billing profile rename',
    publishedBody:
      '## Profile\n\nAfter a billing profile rename, the on-screen invoice can still show the previous legal name until the profile is saved.\n\n## PDF\n\nDownload the invoice again after the profile update. If the PDF times out, record the invoice number and the time of the failed download for support.',
    publishedVisibility: 'public',
    publishedRevision: 1,
    indexState: 'available',
    sections: [
      {
        sectionContext: 'Billing profile',
        content:
          'After a billing profile rename, save the new legal name and download the invoice PDF again. If the download times out, record the invoice number and the time of the failed attempt.',
      },
    ],
  },
  {
    key: 'webhook-retry-operator-notes',
    categoryKey: 'integrations',
    draftTitle: 'Operator notes for webhook retry traces',
    draftBody:
      'Staff-only checklist for duplicate webhook deliveries. Confirm the event ID, the retry count, and the receiver status code before escalating. Do not send this checklist to the customer.',
    draftVisibility: 'internal',
    publicationState: 'published',
    publishedTitle: 'Operator notes for webhook retry traces',
    publishedBody:
      'Staff-only checklist for duplicate webhook deliveries. Confirm the event ID, the retry count, and the receiver status code before escalating. Do not send this checklist to the customer.',
    publishedVisibility: 'internal',
    publishedRevision: 1,
    indexState: null,
    sections: [],
  },
];

for (const fixture of demoKnowledgeCategoryFixtures) {
  if (!demoKnowledgeCategoryKeys.includes(fixture.key)) {
    throw new Error(`Demo knowledge category ${fixture.key} is not registered.`);
  }
}

for (const fixture of demoKnowledgeArticleFixtures) {
  if (!demoKnowledgeArticleKeys.includes(fixture.key)) {
    throw new Error(`Demo knowledge article ${fixture.key} is not registered.`);
  }
}
