import {
  ApiHttpError,
  ApiNetworkError,
  ApiResponseError,
} from "@/lib/api/http-client";

export type ProviderFormField =
  | "displayName"
  | "baseUrl"
  | "modelId"
  | "apiKey";

export type ProviderErrorCopy = {
  readOnly: string;
  sessionExpired: string;
  forbidden: string;
  notFound: string;
  defaultLockedTitle: string;
  defaultLockedBody: string;
  conflict: string;
  unprocessable: string;
  validation: string;
  network: string;
  generic: string;
  fieldDisplayName: string;
  fieldBaseUrl: string;
  fieldModelId: string;
  fieldApiKey: string;
  fieldApiKeyForBaseUrlChange: string;
};

export type ProviderFormAlert = {
  title?: string;
  body: string;
};

export type ProviderApiErrorResult = {
  alert: ProviderFormAlert;
  fieldErrors?: Partial<Record<ProviderFormField, string>>;
  refetchList?: boolean;
};

const providerErrorCopyKeys = [
  "errors.readOnly",
  "errors.sessionExpired",
  "errors.forbidden",
  "errors.notFound",
  "errors.defaultLockedTitle",
  "errors.defaultLockedBody",
  "errors.conflict",
  "errors.unprocessable",
  "errors.validation",
  "errors.network",
  "errors.generic",
  "validation.displayName",
  "validation.baseUrlHttps",
  "validation.modelId",
  "validation.apiKey",
  "validation.apiKeyForBaseUrlChange",
] as const;

type ProviderErrorCopyKey = (typeof providerErrorCopyKeys)[number];

/**
 * Shared copy contract for the AI Assistant settings workspaces and the
 * provider form dialog. Every key belongs to the `aiAssistant` namespace.
 */
export function createProviderErrorCopy(
  t: (key: ProviderErrorCopyKey) => string,
): ProviderErrorCopy {
  return {
    readOnly: t("errors.readOnly"),
    sessionExpired: t("errors.sessionExpired"),
    forbidden: t("errors.forbidden"),
    notFound: t("errors.notFound"),
    defaultLockedTitle: t("errors.defaultLockedTitle"),
    defaultLockedBody: t("errors.defaultLockedBody"),
    conflict: t("errors.conflict"),
    unprocessable: t("errors.unprocessable"),
    validation: t("errors.validation"),
    network: t("errors.network"),
    generic: t("errors.generic"),
    fieldDisplayName: t("validation.displayName"),
    fieldBaseUrl: t("validation.baseUrlHttps"),
    fieldModelId: t("validation.modelId"),
    fieldApiKey: t("validation.apiKey"),
    fieldApiKeyForBaseUrlChange: t("validation.apiKeyForBaseUrlChange"),
  };
}

const formFields: readonly ProviderFormField[] = [
  "displayName",
  "baseUrl",
  "modelId",
  "apiKey",
];

function isFormField(value: unknown): value is ProviderFormField {
  return formFields.includes(value as ProviderFormField);
}

function fieldMessage(copy: ProviderErrorCopy, field: ProviderFormField) {
  switch (field) {
    case "displayName":
      return copy.fieldDisplayName;
    case "baseUrl":
      return copy.fieldBaseUrl;
    case "modelId":
      return copy.fieldModelId;
    case "apiKey":
      return copy.fieldApiKey;
  }
}

/**
 * Maps stable API status/code values (and normalized validation issue paths)
 * to localized copy. Server prose is never rendered directly.
 */
export function mapProviderApiError(
  error: unknown,
  copy: ProviderErrorCopy,
): ProviderApiErrorResult {
  if (error instanceof ApiHttpError) {
    if (error.code === "READ_ONLY_MODE") {
      return { alert: { body: copy.readOnly } };
    }
    if (error.code === "API_KEY_REQUIRED_FOR_BASE_URL_CHANGE") {
      return {
        alert: { body: copy.validation },
        fieldErrors: { apiKey: copy.fieldApiKeyForBaseUrlChange },
      };
    }
    if (error.code === "VALIDATION_ERROR") {
      const fieldErrors: Partial<Record<ProviderFormField, string>> = {};
      for (const issue of error.issues ?? []) {
        const [path] = issue.path;
        if (isFormField(path)) {
          fieldErrors[path] = fieldMessage(copy, path);
        }
      }
      if (Object.keys(fieldErrors).length > 0) {
        return {
          alert: { body: copy.validation },
          fieldErrors,
        };
      }
      return {
        alert: { body: copy.validation },
        fieldErrors: { baseUrl: copy.fieldBaseUrl },
      };
    }
    if (error.status === 401) {
      return { alert: { body: copy.sessionExpired } };
    }
    if (error.status === 403) {
      return { alert: { body: copy.forbidden } };
    }
    if (error.status === 404) {
      return { alert: { body: copy.notFound }, refetchList: true };
    }
    if (error.status === 409 || error.code === "CONFLICT") {
      return {
        alert: {
          title: copy.defaultLockedTitle,
          body: copy.defaultLockedBody,
        },
        refetchList: true,
      };
    }
    if (error.status === 422 || error.code === "UNPROCESSABLE_ENTITY") {
      return { alert: { body: copy.unprocessable }, refetchList: true };
    }
    return { alert: { body: copy.generic } };
  }

  if (error instanceof ApiNetworkError) {
    return { alert: { body: copy.network } };
  }

  if (error instanceof ApiResponseError) {
    return { alert: { body: copy.generic } };
  }

  return { alert: { body: copy.generic } };
}

export type ProviderLoadErrorCopy = {
  sessionExpired: string;
  forbidden: string;
  network: string;
  generic: string;
  title: string;
  body: string;
};

export function mapProviderLoadError(
  error: unknown,
  copy: ProviderLoadErrorCopy,
): { title: string; body: string } {
  if (error instanceof ApiHttpError) {
    if (error.status === 401)
      return { title: copy.title, body: copy.sessionExpired };
    if (error.status === 403)
      return { title: copy.title, body: copy.forbidden };
  }
  if (error instanceof ApiNetworkError) {
    return { title: copy.title, body: copy.network };
  }
  return { title: copy.title, body: copy.body };
}
