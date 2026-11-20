import type {
  CurrentUser,
  ProviderConfiguration,
  ProviderConfigurationUpdateRequest,
} from '@repo/contracts';
import { type DatabaseClient, providerConfiguration, providerDefault, user } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import type { ApiKeyCipher } from './api-key-cipher.js';
import { mapProviderConfigurationRow } from './provider-configuration-mapper.js';

export type UpdateProviderConfigurationResult =
  | { status: 'not_found' }
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'default_locked' }
  | { status: 'invalid_dimensions' }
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

    const [target] = await transaction
      .select({
        id: providerConfiguration.id,
        providerType: providerConfiguration.providerType,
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
    // configuration that became the default after it was opened.
    if (currentDefault.providerConfigurationId === target.id) {
      return { status: 'default_locked' };
    }
    if (target.providerType === 'analysis' && request.requestDimensions === true) {
      return { status: 'invalid_dimensions' };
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
