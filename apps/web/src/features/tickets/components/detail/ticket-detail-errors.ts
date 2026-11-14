import type { useTranslations } from "next-intl";
import {
  ApiHttpError,
  ApiNetworkError,
  ApiResponseError,
} from "@/lib/api/http-client";

type TicketsTranslator = ReturnType<typeof useTranslations<"tickets">>;
type AnalysisTranslator = ReturnType<
  typeof useTranslations<"tickets.analysis">
>;

function protectedReadStatus(status: number): boolean {
  return status === 401 || status === 403 || status === 404;
}

export function isProtectedDetailReadError(error: unknown): boolean {
  if (error instanceof ApiHttpError) {
    return protectedReadStatus(error.status);
  }
  if (error instanceof ApiResponseError) {
    return protectedReadStatus(error.status);
  }
  return false;
}

export function isTransientDetailReadError(
  error: unknown,
  hasLoadedDetail: boolean,
): boolean {
  if (!hasLoadedDetail || isProtectedDetailReadError(error)) {
    return false;
  }
  if (error instanceof ApiNetworkError) return true;
  if (error instanceof ApiHttpError) return error.status >= 500;
  return error instanceof Error;
}

export function detailRefreshErrorMessage(
  t: TicketsTranslator,
  error: unknown,
): string {
  if (error instanceof ApiNetworkError) return t("detailRefreshNetwork");
  if (error instanceof ApiHttpError && error.status >= 500) {
    return t("detailRefreshServer");
  }
  return t("detailRefreshError");
}

export function messagesRefreshErrorMessage(
  t: TicketsTranslator,
  error: unknown,
): string {
  if (error instanceof ApiNetworkError) return t("messagesRefreshNetwork");
  if (error instanceof ApiHttpError && error.status >= 500) {
    return t("messagesRefreshServer");
  }
  return t("messagesRefreshError");
}

export function actionErrorMessage(
  t: TicketsTranslator,
  error: unknown,
): string {
  if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
    return t("errors.replyReadOnly");
  }
  if (error instanceof ApiHttpError && error.status === 401) {
    return t("errors.sessionExpired");
  }
  if (error instanceof ApiHttpError && error.status === 403) {
    return t("errors.statusForbidden");
  }
  if (error instanceof ApiHttpError && error.status === 409) {
    return t("errors.statusConflict");
  }
  if (error instanceof ApiNetworkError) return t("errors.network");
  return t("errors.statusChange");
}

export function assignmentErrorMessage(
  t: TicketsTranslator,
  error: unknown,
): string {
  if (error instanceof ApiHttpError && error.code === "INVALID_ASSIGNEE") {
    return t("errors.assignmentInvalid");
  }
  if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
    return t("errors.assignmentReadOnly");
  }
  if (error instanceof ApiHttpError && error.status === 401) {
    return t("errors.sessionExpired");
  }
  if (error instanceof ApiHttpError && error.status === 403) {
    return t("errors.assignmentForbidden");
  }
  if (error instanceof ApiHttpError && error.status === 404) {
    return t("errors.assignmentNotFound");
  }
  if (error instanceof ApiHttpError && error.status === 409) {
    return t("errors.assignmentConflict");
  }
  if (error instanceof ApiNetworkError) return t("errors.network");
  return t("errors.assignment");
}

export function fieldErrorMessage(
  t: TicketsTranslator,
  error: unknown,
): string {
  if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
    return t("fields.errors.readOnly");
  }
  if (error instanceof ApiHttpError && error.status === 401) {
    return t("errors.sessionExpired");
  }
  if (error instanceof ApiHttpError && error.status === 403) {
    return t("fields.errors.forbidden");
  }
  if (error instanceof ApiHttpError && error.status === 404) {
    return t("fields.errors.notFound");
  }
  if (error instanceof ApiHttpError && error.status === 409) {
    return t("fields.errors.conflict");
  }
  if (error instanceof ApiNetworkError) return t("errors.network");
  return t("fields.errors.save");
}

export function analysisRetryErrorMessage(
  t: TicketsTranslator,
  tAnalysis: AnalysisTranslator,
  error: unknown,
): string {
  if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
    return tAnalysis("retryReadOnly");
  }
  if (error instanceof ApiHttpError && error.status === 401) {
    return t("errors.sessionExpired");
  }
  if (error instanceof ApiHttpError && error.status === 403) {
    return tAnalysis("retryForbidden");
  }
  if (error instanceof ApiHttpError && error.status === 404) {
    return tAnalysis("retryNotFound");
  }
  if (error instanceof ApiHttpError && error.status === 409) {
    return tAnalysis("retryConflict");
  }
  if (error instanceof ApiNetworkError) return t("errors.network");
  return tAnalysis("retryError");
}
