import type { DatabaseClient } from '@repo/db';
import { providerDefault } from '@repo/db';
import { eq } from 'drizzle-orm';

export type ProviderTransaction = Parameters<Parameters<DatabaseClient['db']['transaction']>[0]>[0];

export type LockedEmbeddingDefault = {
  providerConfigurationId: string | null;
  embeddingActivationId: string | null;
  updatedAt: Date;
};

async function ensureEmbeddingDefaultRow(
  transaction: ProviderTransaction,
  now: Date,
): Promise<void> {
  await transaction
    .insert(providerDefault)
    .values({ providerType: 'embedding', updatedAt: now })
    .onConflictDoNothing({ target: providerDefault.providerType });
}

/**
 * Publication, archive, restore, and retry lock the same Embedding default row
 * before reading the active activation and touching the article. Activation
 * takes this row `FOR UPDATE`; the shared lock closes the race where a
 * publication commits outside the rebuild snapshot. Lock order is always
 * default row first, then article row.
 */
export async function lockEmbeddingDefaultForShare(
  transaction: ProviderTransaction,
): Promise<LockedEmbeddingDefault | null> {
  await ensureEmbeddingDefaultRow(transaction, new Date());
  const [row] = await transaction
    .select({
      providerConfigurationId: providerDefault.providerConfigurationId,
      embeddingActivationId: providerDefault.embeddingActivationId,
      updatedAt: providerDefault.updatedAt,
    })
    .from(providerDefault)
    .where(eq(providerDefault.providerType, 'embedding'))
    .for('share')
    .limit(1);
  return row ?? null;
}

export async function lockEmbeddingDefaultForUpdate(
  transaction: ProviderTransaction,
  now: Date,
): Promise<LockedEmbeddingDefault> {
  await ensureEmbeddingDefaultRow(transaction, now);
  const [row] = await transaction
    .select({
      providerConfigurationId: providerDefault.providerConfigurationId,
      embeddingActivationId: providerDefault.embeddingActivationId,
      updatedAt: providerDefault.updatedAt,
    })
    .from(providerDefault)
    .where(eq(providerDefault.providerType, 'embedding'))
    .for('update')
    .limit(1);
  if (!row) throw new Error('Embedding provider default row was not available');
  return row;
}
