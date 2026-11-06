import type { useTranslations } from "next-intl";
import { ApiHttpError, ApiNetworkError } from "@/lib/api/http-client";

type TicketsTranslator = ReturnType<typeof useTranslations<"tickets">>;

export function replyErrorMessage(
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
    return t("errors.replyForbidden");
  }
  if (error instanceof ApiHttpError && error.status === 409) {
    return t("errors.replyConflict");
  }
  if (error instanceof ApiNetworkError) return t("errors.network");
  return t("errors.reply");
}

export function noteErrorMessage(t: TicketsTranslator, error: unknown): string {
  if (error instanceof ApiHttpError && error.code === "READ_ONLY_MODE") {
    return t("errors.internalNoteReadOnly");
  }
  if (error instanceof ApiHttpError && error.status === 401) {
    return t("errors.sessionExpired");
  }
  if (error instanceof ApiHttpError && error.status === 403) {
    return t("errors.internalNoteForbidden");
  }
  if (error instanceof ApiHttpError && error.status === 409) {
    return t("errors.internalNoteConflict");
  }
  if (error instanceof ApiNetworkError) return t("errors.network");
  return t("errors.internalNote");
}
