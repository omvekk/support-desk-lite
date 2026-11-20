import { providerBaseUrlSchema } from '@repo/contracts';
import { type DatabaseClient, providerConfiguration, providerDefault } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import type { ApiKeyCipher } from './api-key-cipher.js';

/**
 * Immutable analysis provider values captured once per Worker attempt. The
 * plaintext key never leaves the Worker process.
 */
export type AnalysisProviderSnapshot = Readonly<{
  providerConfigurationId: string;
  baseURL: string;
  model: string;
  apiKey: string;
}>;

export type AnalysisProviderResolver = () => Promise<AnalysisProviderSnapshot | null>;

/**
 * Reads the current AI Analysis default and its configuration directly from
 * PostgreSQL. There is intentionally no module-level cache: callers load one
 * snapshot per analysis attempt so a later BullMQ attempt sees the latest
 * default without restarting the Worker.
 *
 * Missing pointers, mismatched provider types, invalid values, undecryptable
 * keys, and database failures all resolve to null so the caller follows the
 * existing sanitized provider_unavailable failure path.
 */
export function createAnalysisProviderResolver(options: {
  database: DatabaseClient['db'];
  cipher: ApiKeyCipher;
}): AnalysisProviderResolver {
  return async () => {
    try {
      const [row] = await options.database
        .select({
          providerConfigurationId: providerConfiguration.id,
          providerType: providerConfiguration.providerType,
          baseURL: providerConfiguration.baseUrl,
          model: providerConfiguration.modelId,
          apiKeyEncrypted: providerConfiguration.apiKeyEncrypted,
        })
        .from(providerDefault)
        .innerJoin(
          providerConfiguration,
          and(
            eq(providerConfiguration.id, providerDefault.providerConfigurationId),
            eq(providerConfiguration.providerType, providerDefault.providerType),
          ),
        )
        .where(eq(providerDefault.providerType, 'analysis'))
        .limit(1);

      if (row?.providerType !== 'analysis') return null;
      const baseURL = providerBaseUrlSchema.safeParse(row.baseURL);
      if (!baseURL.success) return null;
      const model = row.model.trim();
      if (!model) return null;

      const apiKey = options.cipher.decrypt(row.apiKeyEncrypted, 'analysis').trim();
      if (!apiKey) return null;

      return Object.freeze({
        providerConfigurationId: row.providerConfigurationId,
        baseURL: baseURL.data,
        model,
        apiKey,
      });
    } catch {
      return null;
    }
  };
}
