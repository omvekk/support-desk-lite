import type {
  CurrentUser,
  ProviderConfiguration,
  ProviderConfigurationCreateRequest,
} from '@repo/contracts';
import { type DatabaseClient, providerConfiguration, user } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import type { ApiKeyCipher } from './api-key-cipher.js';
import { mapProviderConfigurationRow } from './provider-configuration-mapper.js';

export type CreateProviderConfigurationResult =
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'created'; configuration: ProviderConfiguration };

export async function createProviderConfiguration(
  database: DatabaseClient['db'],
  currentUser: CurrentUser,
  request: ProviderConfigurationCreateRequest,
  apiKeyCipher: ApiKeyCipher,
  businessWritesAllowed: boolean,
): Promise<CreateProviderConfigurationResult> {
  return database.transaction(async (transaction) => {
    const [activeUser] = await transaction
      .select({ id: user.id })
      .from(user)
      .where(
        and(
          eq(user.id, currentUser.id),
          eq(user.role, currentUser.role),
          eq(user.status, 'active'),
        ),
      )
      .for('share')
      .limit(1);
    if (!activeUser) return { status: 'inactive_user' };
    if (!businessWritesAllowed) return { status: 'read_only' };

    const now = new Date();
    const [created] = await transaction
      .insert(providerConfiguration)
      .values({
        providerType: request.providerType,
        displayName: request.displayName,
        baseUrl: request.baseUrl,
        modelId: request.modelId,
        apiKeyEncrypted: apiKeyCipher.encrypt(request.apiKey, request.providerType),
        requestDimensions: request.providerType === 'analysis' ? false : request.requestDimensions,
        createdAt: now,
        updatedAt: now,
      })
      .returning({
        id: providerConfiguration.id,
        providerType: providerConfiguration.providerType,
        displayName: providerConfiguration.displayName,
        baseUrl: providerConfiguration.baseUrl,
        modelId: providerConfiguration.modelId,
        requestDimensions: providerConfiguration.requestDimensions,
        createdAt: providerConfiguration.createdAt,
        updatedAt: providerConfiguration.updatedAt,
      });
    if (!created) throw new Error('Provider configuration creation did not return a row');

    return { status: 'created', configuration: mapProviderConfigurationRow(created, false) };
  });
}
