import type { CurrentUser, ProviderDefault, ProviderType } from '@repo/contracts';
import { type DatabaseClient, providerConfiguration, providerDefault, user } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { mapProviderDefaultRow } from './provider-configuration-mapper.js';

export type ActivateProviderConfigurationOptions = {
  businessWritesAllowed: boolean;
  supportedProviderTypes: readonly ProviderType[];
};

export type ActivateProviderConfigurationResult =
  | { status: 'not_found' }
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'unsupported_type' }
  | {
      status: 'activated' | 'unchanged';
      default: ProviderDefault;
      changed: boolean;
      previousProviderConfigurationId: string | null;
    };

export async function activateProviderConfiguration(
  database: DatabaseClient['db'],
  providerConfigurationId: string,
  currentUser: CurrentUser,
  options: ActivateProviderConfigurationOptions,
): Promise<ActivateProviderConfigurationResult> {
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
    if (!options.businessWritesAllowed) return { status: 'read_only' };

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
    if (!options.supportedProviderTypes.includes(target.providerType)) {
      return { status: 'unsupported_type' };
    }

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
        updatedAt: providerDefault.updatedAt,
      })
      .from(providerDefault)
      .where(eq(providerDefault.providerType, target.providerType))
      .for('update')
      .limit(1);
    if (!currentDefault) throw new Error('Provider default row was not available');

    if (currentDefault.providerConfigurationId === target.id) {
      return {
        status: 'unchanged',
        default: mapProviderDefaultRow({
          providerType: target.providerType,
          providerConfigurationId: target.id,
          updatedAt: currentDefault.updatedAt,
        }),
        changed: false,
        previousProviderConfigurationId: target.id,
      };
    }

    const [updated] = await transaction
      .update(providerDefault)
      .set({ providerConfigurationId: target.id, updatedAt: now })
      .where(eq(providerDefault.providerType, target.providerType))
      .returning({
        providerType: providerDefault.providerType,
        providerConfigurationId: providerDefault.providerConfigurationId,
        updatedAt: providerDefault.updatedAt,
      });
    if (!updated?.providerConfigurationId) {
      throw new Error('Provider default activation did not return a configuration');
    }

    return {
      status: 'activated',
      default: mapProviderDefaultRow({
        providerType: updated.providerType,
        providerConfigurationId: updated.providerConfigurationId,
        updatedAt: updated.updatedAt,
      }),
      changed: true,
      previousProviderConfigurationId: currentDefault.providerConfigurationId,
    };
  });
}
