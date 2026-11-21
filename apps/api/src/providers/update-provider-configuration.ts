import { subject } from '@casl/ability';
import type {
  CurrentUser,
  ProviderConfiguration,
  ProviderConfigurationUpdateRequest,
} from '@repo/contracts';
import { type DatabaseClient, providerConfiguration, providerDefault } from '@repo/db';
import { eq } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';
import type { ApiKeyCipher } from './api-key-cipher.js';
import { mapProviderConfigurationRow } from './provider-configuration-mapper.js';
import { checkProviderWriteAccess } from './write-access.js';

export type UpdateProviderConfigurationResult =
  | { status: 'not_found' }
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'default_locked' }
  | { status: 'invalid_dimensions' }
  | { status: 'api_key_required' }
  | { status: 'updated'; configuration: ProviderConfiguration };

export async function updateProviderConfiguration(
  database: DatabaseClient['db'],
  providerConfigurationId: string,
  currentUser: CurrentUser,
  request: ProviderConfigurationUpdateRequest,
  apiKeyCipher: ApiKeyCipher,
  businessWritesAllowed: boolean,
): Promise<UpdateProviderConfigurationResult> {
  return database.transaction(async (transaction) => {
    const now = new Date();

    const access = await checkProviderWriteAccess(transaction, currentUser, businessWritesAllowed);
    if (access) return access;

    const [target] = await transaction
      .select({
        id: providerConfiguration.id,
        providerType: providerConfiguration.providerType,
        baseUrl: providerConfiguration.baseUrl,
      })
      .from(providerConfiguration)
      .where(eq(providerConfiguration.id, providerConfigurationId))
      .for('update')
      .limit(1);
    if (!target) return { status: 'not_found' };

    await transaction
      .insert(providerDefault)
      .values({
        providerType: target.providerType,
        providerConfigurationId: null,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: providerDefault.providerType });
    const [currentDefault] = await transaction
      .select({
        providerConfigurationId: providerDefault.providerConfigurationId,
      })
      .from(providerDefault)
      .where(eq(providerDefault.providerType, target.providerType))
      .for('update')
      .limit(1);
    if (!currentDefault) throw new Error('Provider default row was not available');

    // The locked default row is authoritative, so a stale form cannot edit a
    // configuration that became the default after it was opened. Apply the
    // resource condition too, so the CASL rule and the write boundary cannot
    // drift apart.
    const isDefault = currentDefault.providerConfigurationId === target.id;
    if (
      isDefault ||
      !defineBusinessAbility(currentUser).can(
        'update',
        subject('ProviderConfiguration', {
          id: target.id,
          providerType: target.providerType,
          isDefault,
        }),
      )
    ) {
      return { status: 'default_locked' };
    }
    if (target.providerType === 'analysis' && request.requestDimensions === true) {
      return { status: 'invalid_dimensions' };
    }
    // The stored Base URL is authoritative. A replacement key must accompany
    // an actual normalized URL change; trailing-slash-only edits keep the key.
    if (
      request.baseUrl !== undefined &&
      request.baseUrl !== target.baseUrl &&
      request.apiKey === undefined
    ) {
      return { status: 'api_key_required' };
    }

    const [updated] = await transaction
      .update(providerConfiguration)
      .set({
        ...(request.displayName === undefined ? {} : { displayName: request.displayName }),
        ...(request.baseUrl === undefined ? {} : { baseUrl: request.baseUrl }),
        ...(request.modelId === undefined ? {} : { modelId: request.modelId }),
        ...(request.apiKey === undefined
          ? {}
          : { apiKeyEncrypted: apiKeyCipher.encrypt(request.apiKey, target.providerType) }),
        ...(request.requestDimensions === undefined
          ? {}
          : {
              requestDimensions:
                target.providerType === 'analysis' ? false : request.requestDimensions,
            }),
        updatedAt: now,
      })
      .where(eq(providerConfiguration.id, target.id))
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
    if (!updated) return { status: 'not_found' };

    return { status: 'updated', configuration: mapProviderConfigurationRow(updated, false) };
  });
}
