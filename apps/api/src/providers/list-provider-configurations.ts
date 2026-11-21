import type { ProviderConfigurationList, ProviderDefault } from '@repo/contracts';
import { type DatabaseClient, providerConfiguration, providerDefault } from '@repo/db';
import { asc } from 'drizzle-orm';
import {
  mapProviderConfigurationRow,
  mapProviderDefaultRow,
} from './provider-configuration-mapper.js';

function toDefault(
  row:
    | {
        providerType: 'analysis' | 'embedding';
        providerConfigurationId: string | null;
        updatedAt: Date;
      }
    | undefined,
): ProviderDefault | null {
  if (!row?.providerConfigurationId) return null;
  return mapProviderDefaultRow({
    providerType: row.providerType,
    providerConfigurationId: row.providerConfigurationId,
    updatedAt: row.updatedAt,
  });
}

export async function listProviderConfigurations(
  database: DatabaseClient['db'],
): Promise<ProviderConfigurationList> {
  const rows = await database
    .select({
      id: providerConfiguration.id,
      providerType: providerConfiguration.providerType,
      displayName: providerConfiguration.displayName,
      baseUrl: providerConfiguration.baseUrl,
      modelId: providerConfiguration.modelId,
      requestDimensions: providerConfiguration.requestDimensions,
      createdAt: providerConfiguration.createdAt,
      updatedAt: providerConfiguration.updatedAt,
    })
    .from(providerConfiguration)
    .orderBy(
      asc(providerConfiguration.providerType),
      asc(providerConfiguration.createdAt),
      asc(providerConfiguration.id),
    );

  const defaultRows = await database
    .select({
      providerType: providerDefault.providerType,
      providerConfigurationId: providerDefault.providerConfigurationId,
      updatedAt: providerDefault.updatedAt,
    })
    .from(providerDefault);

  const defaults = {
    analysis: toDefault(defaultRows.find((row) => row.providerType === 'analysis')),
    embedding: toDefault(defaultRows.find((row) => row.providerType === 'embedding')),
  };

  return {
    items: rows.map((row) =>
      mapProviderConfigurationRow(
        row,
        defaults[row.providerType]?.providerConfigurationId === row.id,
      ),
    ),
    defaults,
  };
}
