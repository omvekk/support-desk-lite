"use client";

import type { ProviderConfiguration, ProviderType } from "@repo/contracts";
import {
  AlertTriangle,
  LoaderCircle,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProviderRow } from "./provider-row";

type LoadError = { title: string; body: string };

export function ProviderListSection({
  id,
  providerType,
  providers,
  currentDefault,
  isPending,
  loadError,
  loadingText,
  emptyTitle,
  emptyBody,
  addLabel,
  listHint,
  activationPendingId,
  onAdd,
  onEdit,
  onSetDefault,
  onRetry,
  actionFeedback,
}: {
  id: string;
  providerType: ProviderType;
  providers: ProviderConfiguration[];
  currentDefault: ProviderConfiguration | null;
  isPending: boolean;
  loadError: LoadError | null;
  loadingText: string;
  emptyTitle: string;
  emptyBody: string;
  addLabel: string;
  listHint: string;
  activationPendingId: string | null;
  onAdd: () => void;
  onEdit: (provider: ProviderConfiguration) => void;
  onSetDefault: (provider: ProviderConfiguration) => void;
  onRetry: () => void;
  actionFeedback?: { providerId: string; message: string } | null;
}) {
  const t = useTranslations("aiAssistant");
  const headingId = `${id}-heading`;

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2
          className="m-0 text-[15px] font-semibold tracking-[0.01em] text-foreground"
          id={headingId}
        >
          {t("providersHeading")}
        </h2>
        <Badge className="h-5 rounded-[5px] border-0 bg-[var(--surface-3)] px-1.5 py-0 text-[11.5px] font-medium text-muted-foreground">
          {isPending ? "…" : t("savedCount", { n: providers.length })}
        </Badge>
        <span className="flex-1" />
        <span className="text-[12px] text-muted-foreground">{listHint}</span>
      </div>

      {isPending ? (
        <div aria-live="polite" className="grid gap-2.5">
          <p className="m-0 flex items-center gap-2 text-[13.5px] text-muted-foreground">
            <LoaderCircle aria-hidden className="animate-spin" size={14} />
            {loadingText}
          </p>
          <div className="h-[92px] animate-pulse rounded-[14px] border border-border bg-[var(--surface-3)]" />
          <div className="h-[92px] animate-pulse rounded-[14px] border border-border bg-[var(--surface-3)]" />
        </div>
      ) : loadError ? (
        <div className="grid justify-items-start gap-2.5 rounded-[14px] border border-danger-line bg-danger-soft px-4 py-4">
          <span className="grid size-9 place-items-center rounded-[9px] bg-card text-danger">
            <AlertTriangle aria-hidden size={18} />
          </span>
          <div>
            <h3 className="m-0 text-[15px] font-semibold text-foreground">
              {loadError.title}
            </h3>
            <p className="mt-1 mb-0 max-w-[56ch] text-[13.5px] leading-[1.55] text-muted-foreground">
              {loadError.body}
            </p>
          </div>
          <Button
            className="text-[13px]! font-semibold!"
            onClick={onRetry}
            size="sm"
            type="button"
            variant="outline"
          >
            <RefreshCw aria-hidden size={13} />
            {t("retry")}
          </Button>
        </div>
      ) : providers.length === 0 ? (
        <div className="grid justify-items-start gap-2.5 rounded-[14px] border border-border bg-card px-5 py-6 shadow-1">
          <span className="grid size-10 place-items-center rounded-[10px] bg-[var(--surface-3)] text-accent-foreground">
            <Sparkles aria-hidden size={20} />
          </span>
          <div>
            <h3 className="m-0 text-[15px] font-semibold text-foreground">
              {emptyTitle}
            </h3>
            <p className="mt-1 mb-0 max-w-[56ch] text-[13.5px] leading-[1.55] text-muted-foreground">
              {emptyBody}
            </p>
          </div>
          <Button
            className="h-8 border border-foreground bg-foreground px-2.5 text-[13px]! font-semibold! text-primary-foreground hover:bg-foreground/85"
            onClick={onAdd}
            size="sm"
            type="button"
          >
            <Plus aria-hidden size={13} />
            {addLabel}
          </Button>
        </div>
      ) : (
        <>
          {currentDefault ? (
            <div
              className="mb-2.5 flex items-start gap-2 rounded-[10px] border border-info-line bg-info-soft px-3 py-2.5 text-[12.5px] leading-[1.55] text-[var(--ink-2)]"
              role="note"
            >
              <Lock
                aria-hidden
                className="mt-0.5 shrink-0 text-info"
                size={13}
              />
              <p className="m-0">
                {providers.length <= 1
                  ? t("defaultLockOne", {
                      name: currentDefault.displayName,
                    })
                  : t("defaultLockMany", {
                      name: currentDefault.displayName,
                    })}
              </p>
            </div>
          ) : null}
          <ul className="grid list-none gap-2.5 p-0">
            {providers.map((provider) => (
              <ProviderRow
                actionFeedback={
                  actionFeedback?.providerId === provider.id
                    ? actionFeedback.message
                    : null
                }
                activationPending={activationPendingId === provider.id}
                key={provider.id}
                onEdit={onEdit}
                onSetDefault={onSetDefault}
                provider={provider}
                providerType={providerType}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
