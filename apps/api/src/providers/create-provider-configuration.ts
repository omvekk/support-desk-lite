import type {
  CurrentUser,
  ProviderConfiguration,
  ProviderConfigurationCreateRequest,
} from '@repo/contracts';
import { type DatabaseClient, providerConfiguration } from '@repo/db';
import type { ApiKeyCipher } from './api-key-cipher.js';
import { mapProviderConfigurationRow } from './provider-configuration-mapper.js';
import { checkProviderWriteAccess } from './write-access.js';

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
    const access = await checkProviderWriteAccess(transaction, currentUser, businessWritesAllowed);
    if (access) return access;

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
