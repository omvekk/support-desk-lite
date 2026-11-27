"use client";

import type { ProviderConfiguration, ProviderType } from "@repo/contracts";
import { Check, Layers, LoaderCircle, Pencil, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function ProviderRow({
  provider,
  providerType,
  activationPending,
  actionFeedback,
  onEdit,
  onSetDefault,
}: {
  provider: ProviderConfiguration;
  providerType: ProviderType;
  activationPending: boolean;
  actionFeedback: string | null;
  onEdit: (provider: ProviderConfiguration) => void;
  onSetDefault: (provider: ProviderConfiguration) => void;
}) {
  const t = useTranslations("aiAssistant");
  const isVector = providerType === "embedding";
  const Icon = isVector ? Layers : Sparkles;

  return (
    <li
      className={`rounded-[14px] border bg-card px-4 py-3.5 shadow-1 transition-colors ${
        provider.isDefault
          ? "border-accent-line"
          : "border-border hover:border-input"
      }`}
      data-provider-id={provider.id}
      data-default={provider.isDefault ? "true" : "false"}
      tabIndex={provider.isDefault ? -1 : undefined}
    >
      <div className="grid gap-3 min-[760px]:grid-cols-[minmax(0,1fr)_auto] min-[760px]:items-start">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className={`grid size-9 shrink-0 place-items-center rounded-[9px] ${
              provider.isDefault
                ? "bg-accent-soft text-accent-foreground"
                : "bg-[var(--surface-3)] text-[var(--ink-2)]"
            }`}
          >
            <Icon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="m-0 break-words text-[15px] font-semibold leading-[1.35] text-foreground">
                {provider.displayName}
              </h3>
              {provider.isDefault ? (
                <span className="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-full border border-accent-line bg-accent-soft px-1.5 text-[11px] font-semibold text-accent-foreground">
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full bg-current"
                  />
                  {t("currentDefault")}
                </span>
              ) : (
                <span className="inline-flex h-5 items-center whitespace-nowrap rounded-full bg-[var(--surface-3)] px-1.5 text-[11px] font-semibold text-muted-foreground">
                  {t("candidate")}
                </span>
              )}
              <span className="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-[5px] bg-[var(--surface-3)] px-1.5 text-[10.5px] font-medium text-muted-foreground">
                <Icon aria-hidden size={10} />
                {isVector
                  ? provider.requestDimensions
                    ? t("requestsDimensions")
                    : t("defaultDimensions")
                  : t("chatCompletions")}
              </span>
            </div>
            <div className="mt-2 grid gap-1 text-[12.5px] leading-[1.45] text-muted-foreground">
              <p className="m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span>{t("baseUrl")}</span>
                <code className="break-all font-mono text-[11.5px] text-[var(--ink-2)]">
                  {provider.baseUrl}
                </code>
              </p>
              <p className="m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span>{t("modelId")}</span>
                <code className="break-all font-mono text-[11.5px] text-[var(--ink-2)]">
                  {provider.modelId}
                </code>
              </p>
              {isVector ? (
                <p className="m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span>{t("useScope")}</span>
                  <span>{t("documentAndQuery")}</span>
                </p>
              ) : null}
              <p className="m-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span>{t("apiKey")}</span>
                <span>{t("keyConfigured")}</span>
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 min-[760px]:justify-end">
          {provider.isDefault ? (
            <div className="grid justify-items-end gap-1 max-[760px]:justify-items-start">
              <span
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-accent-soft px-2.5 text-[12.5px] font-semibold text-accent-foreground"
                title={t("defaultRowLocked")}
              >
                <Check aria-hidden size={13} />
                {t("inUse")}
              </span>
              <p className="m-0 max-w-[30ch] text-[11.5px] leading-[1.45] text-muted-foreground max-[760px]:max-w-none">
                {t("defaultRowLocked")}
              </p>
            </div>
          ) : (
            <>
              <Button
                aria-label={`${t("edit")} ${provider.displayName}`}
                className="text-[13px]! font-semibold!"
                data-edit-provider={provider.id}
                disabled={activationPending}
                onClick={() => onEdit(provider)}
                size="sm"
                type="button"
                variant="outline"
              >
                <Pencil aria-hidden size={14} />
                {t("edit")}
              </Button>
              <Button
                aria-label={`${t("setAsDefault")} ${provider.displayName}`}
                className="text-[13px]! font-semibold!"
                data-set-default={provider.id}
                disabled={activationPending}
                onClick={() => onSetDefault(provider)}
                size="sm"
                type="button"
                variant="outline"
              >
                {activationPending ? (
                  <LoaderCircle
                    aria-hidden
                    className="animate-spin"
                    size={14}
                  />
                ) : (
                  <Check aria-hidden size={14} />
                )}
                {activationPending ? t("switchingDefault") : t("setAsDefault")}
              </Button>
            </>
          )}
        </div>
      </div>
      {actionFeedback ? (
        <p
          aria-live="polite"
          className="mt-2 rounded-[7px] border border-danger-line bg-danger-soft px-3 py-2.5 text-[13px] leading-[1.5] text-danger"
          role="status"
        >
          {actionFeedback}
        </p>
      ) : null}
    </li>
  );
}
