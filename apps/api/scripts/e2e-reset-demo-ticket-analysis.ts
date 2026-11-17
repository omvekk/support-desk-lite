import { createDbClient, ticketAnalysis } from '@repo/db';
import { eq } from 'drizzle-orm';
import { demoFixtureUuid } from '../src/demo/demo-fixture-ids.js';
import { assertIsolatedTestDatabaseUrl } from '../src/testing/isolated-test-env.js';

/**
 * Playwright runs reuse demo rows via onConflictDoNothing. Restore analysis
 * presentation fields that journeys depend on (failed reply vs insufficient).
 */
const resetRows = [
  {
    id: demoFixtureUuid('analysis/workspace-export'),
    status: 'completed' as const,
    replyStatus: 'insufficient_knowledge' as const,
    suggestedReply: null,
    replyFailureReason: null,
    failureReason: null,
  },
  {
    id: demoFixtureUuid('analysis/recovery-email'),
    status: 'failed' as const,
    replyStatus: 'failed' as const,
    suggestedReply: '我们会先核实账户信息，并在验证通过后协助更新安全邮箱。',
    replyFailureReason: 'provider_unavailable' as const,
    failureReason: null,
  },
];

const databaseUrl = assertIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const database = createDbClient(databaseUrl);

try {
  for (const row of resetRows) {
    await database.db
      .update(ticketAnalysis)
      .set({
        status: row.status,
        replyStatus: row.replyStatus,
        suggestedReply: row.suggestedReply,
        replyFailureReason: row.replyFailureReason,
        failureReason: row.failureReason,
      })
      .where(eq(ticketAnalysis.id, row.id));
  }
  console.log('[e2e] reset demo ticket analysis presentation fields');
} finally {
  await database.pool.end();
}
