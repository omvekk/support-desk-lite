import type { ProviderConfiguration, ProviderDefault, ProviderType } from '@repo/contracts';

export type ProviderConfigurationRow = {
  id: string;
  providerType: ProviderType;
  displayName: string;
  baseUrl: string;
  modelId: string;
  requestDimensions: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export function mapProviderConfigurationRow(
  row: ProviderConfigurationRow,
  isDefault: boolean,
): ProviderConfiguration {
  return {
    id: row.id,
    providerType: row.providerType,
    displayName: row.displayName,
    baseUrl: row.baseUrl,
    modelId: row.modelId,
    requestDimensions: row.requestDimensions,
    isDefault,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapProviderDefaultRow(row: {
  providerType: ProviderType;
  providerConfigurationId: string;
  updatedAt: Date;
}): ProviderDefault {
  return {
    providerType: row.providerType,
    providerConfigurationId: row.providerConfigurationId,
    updatedAt: row.updatedAt.toISOString(),
  };
}
