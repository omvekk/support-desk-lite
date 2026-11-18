export type KnowledgeValidationDocument = {
  id: string;
  sectionContext: string;
  content: string;
};

export type KnowledgeValidationScenario = {
  id: string;
  languageCase: 'chinese' | 'english' | 'mixed';
  kind: 'supported' | 'unrelated';
  subject: string;
  description: string;
  expectedDocumentIds: string[];
};

/** Fixed fictional Public Knowledge used only by provider validation. */
export const knowledgeValidationDocuments: KnowledgeValidationDocument[] = [
  {
    id: 'csv-export-timeout',
    sectionContext: 'Reporting exports',
    content:
      'When CSV export requests exceed 20 MB after date filters are applied, the API may return HTTP 504. Retry with a narrower range or split the export. Collect the trace id shown in support replies when escalating.',
  },
  {
    id: 'password-reset',
    sectionContext: 'Account access',
    content:
      'Password reset links expire after fifteen minutes. Request a new link from the sign-in page and open it in the same browser profile. Contact support if the link fails twice in a private window.',
  },
  {
    id: 'webhook-retry',
    sectionContext: 'Developer integrations',
    content:
      'Webhook deliveries retry up to three times with exponential backoff when your endpoint returns 5xx. 日期筛选 and mixed payloads remain supported; verify signatures before processing.',
  },
];

export const knowledgeValidationScenarios: KnowledgeValidationScenario[] = [
  {
    id: 'supported-chinese-export',
    languageCase: 'chinese',
    kind: 'supported',
    subject: '大文件 CSV 导出返回 504',
    description:
      '您好，导出超过 20 MB 的 CSV 时接口会返回 HTTP 504。使用日期筛选后更容易复现，页面没有显示 trace id。',
    expectedDocumentIds: ['csv-export-timeout'],
  },
  {
    id: 'supported-english-reset',
    languageCase: 'english',
    kind: 'supported',
    subject: 'Cannot reset my password',
    description:
      'The reset link expires immediately after I request it. I tried twice from a private browser window.',
    expectedDocumentIds: ['password-reset'],
  },
  {
    id: 'supported-mixed-webhook',
    languageCase: 'mixed',
    kind: 'supported',
    subject: 'Webhook 5xx after 日期筛选',
    description:
      'Our endpoint returns HTTP 502 briefly and we need to know whether deliveries will retry automatically.',
    expectedDocumentIds: ['webhook-retry'],
  },
  {
    id: 'unrelated-billing',
    languageCase: 'english',
    kind: 'unrelated',
    subject: 'Invoice line items look wrong',
    description:
      'The March invoice lists an enterprise seat we cancelled last year. Please correct the billing profile before renewal.',
    expectedDocumentIds: [],
  },
];

/** Extra strings to exercise embedding batch windows without additional paid indexing. */
export const knowledgeValidationBatchPadding: string[] = Array.from(
  { length: 22 },
  (_, index) => `Fictional padding document ${index + 1} for bounded batching validation.`,
);
