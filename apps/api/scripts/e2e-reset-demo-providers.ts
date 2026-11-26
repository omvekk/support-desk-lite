import {
  createDbClient,
  embeddingActivation,
  providerConfiguration,
  providerDefault,
} from '@repo/db';
import { and, eq, ne } from 'drizzle-orm';
import { demoAnalysisProviderConfigurationId } from '../src/demo/demo-analysis-provider-fixture.js';
import {
  demoEmbeddingActivationId,
  demoEmbeddingProviderConfigurationId,
} from '../src/demo/demo-knowledge-fixtures.js';
import { assertIsolatedTestDatabaseUrl } from '../src/testing/isolated-test-env.js';

const databaseUrl = assertIsolatedTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const database = createDbClient(databaseUrl);

try {
  await database.db.transaction(async (transaction) => {
    await transaction
      .delete(providerDefault)
      .where(
        and(
          ne(providerDefault.providerConfigurationId, demoEmbeddingProviderConfigurationId),
          eq(providerDefault.providerType, 'embedding'),
        ),
      );
    await transaction.delete(providerDefault).where(eq(providerDefault.providerType, 'analysis'));

    await transaction
      .delete(embeddingActivation)
      .where(ne(embeddingActivation.id, demoEmbeddingActivationId));

    await transaction
      .delete(providerConfiguration)
      .where(
        and(
          ne(providerConfiguration.id, demoEmbeddingProviderConfigurationId),
          ne(providerConfiguration.id, demoAnalysisProviderConfigurationId),
        ),
      );

    await transaction
      .insert(providerDefault)
      .values({
        providerType: 'embedding',
        providerConfigurationId: demoEmbeddingProviderConfigurationId,
        embeddingActivationId: demoEmbeddingActivationId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: providerDefault.providerType,
        set: {
          providerConfigurationId: demoEmbeddingProviderConfigurationId,
          embeddingActivationId: demoEmbeddingActivationId,
          updatedAt: new Date(),
        },
      });
  });
  console.log('[e2e] reset provider configurations and defaults');
} finally {
  await database.pool.end();
}
