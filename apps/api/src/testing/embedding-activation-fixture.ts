import type { DatabaseClient } from '@repo/db';
import { embeddingActivation, providerConfiguration, providerDefault } from '@repo/db';
import { eq } from 'drizzle-orm';
import { createApiKeyCipher } from '../providers/api-key-cipher.js';

const testEncryptionKey = Buffer.alloc(32, 7);

export const testApiKeyCipher = createApiKeyCipher(testEncryptionKey);
export const testEncryptionKeyBase64 = testEncryptionKey.toString('base64');

export type TestEmbeddingActivation = {
  activationId: string;
  providerConfigurationId: string;
};

/**
 * Creates a deterministic active Embedding activation directly in the
 * database. Tests that exercise retrieval or indexing use this instead of a
 * real provider; the cipher matches `testEncryptionKeyBase64`.
 */
export async function createTestEmbeddingActivation(
  database: DatabaseClient['db'],
  options: {
    label: string;
    requestDimensions?: boolean;
    modelId?: string;
    makeDefault?: boolean;
    activatedAt?: Date;
  },
): Promise<TestEmbeddingActivation> {
  const now = options.activatedAt ?? new Date();
  const [configuration] = await database
    .insert(providerConfiguration)
    .values({
      providerType: 'embedding',
      displayName: `Test embedding ${options.label}`,
      baseUrl: 'https://embedding.example.test/v1',
      modelId: options.modelId ?? `test-embedding-${options.label}`,
      apiKeyEncrypted: testApiKeyCipher.encrypt(`sk-${options.label}`, 'embedding'),
      requestDimensions: options.requestDimensions ?? false,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: providerConfiguration.id });
  if (!configuration) throw new Error('Test embedding configuration was not created');

  const [activation] = await database
    .insert(embeddingActivation)
    .values({
      providerConfigurationId: configuration.id,
      modelId: options.modelId ?? `test-embedding-${options.label}`,
      baseUrl: 'https://embedding.example.test/v1',
      requestDimensions: options.requestDimensions ?? false,
      activatedAt: now,
    })
    .returning({ id: embeddingActivation.id });
  if (!activation) throw new Error('Test embedding activation was not created');

  if (options.makeDefault !== false) {
    await database
      .insert(providerDefault)
      .values({
        providerType: 'embedding',
        providerConfigurationId: configuration.id,
        embeddingActivationId: activation.id,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: providerDefault.providerType,
        set: {
          providerConfigurationId: configuration.id,
          embeddingActivationId: activation.id,
          updatedAt: now,
        },
      });
  }

  return {
    activationId: activation.id,
    providerConfigurationId: configuration.id,
  };
}

/** Removes a test activation and configuration after its articles are gone. */
export async function deleteTestEmbeddingActivation(
  database: DatabaseClient['db'],
  activation: TestEmbeddingActivation,
): Promise<void> {
  await database
    .delete(providerDefault)
    .where(eq(providerDefault.embeddingActivationId, activation.activationId));
  await database
    .delete(embeddingActivation)
    .where(eq(embeddingActivation.id, activation.activationId));
  await database
    .delete(providerConfiguration)
    .where(eq(providerConfiguration.id, activation.providerConfigurationId));
}
