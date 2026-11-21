"use client";

import type {
  ProviderConfiguration,
  ProviderConfigurationList,
} from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info, Layers, LoaderCircle, Plus, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { clientEnv } from "@/config/env.client";
import { IndexAside } from "@/features/ai-assistant/components/embedding-rebuild-panel";
import { ProviderFormDialog } from "@/features/ai-assistant/components/provider-form-dialog";
import { ProviderListSection } from "@/features/ai-assistant/components/provider-list-section";
import {
  NoAccessPanel,
  ReadOnlyBanner,
  SettingsAlert,
  type SettingsFeedback,
} from "@/features/ai-assistant/components/settings-feedback";
import { SettingsPageLoadError } from "@/features/ai-assistant/components/settings-load-error";
import {
  SettingsChip,
  SettingsPageHeader,
  SummaryCell,
  SummaryGrid,
} from "@/features/ai-assistant/components/settings-page-header";
import { VectorSwitchDialog } from "@/features/ai-assistant/components/vector-switch-dialog";
import {
  createProviderErrorCopy,
  mapProviderApiError,
  mapProviderLoadError,
} from "@/features/ai-assistant/errors";
import { aiAssistantPageMainClass } from "@/features/ai-assistant/page-classes";
import {
  embeddingRebuildSummaryQueryOptions,
  providerConfigurationListQueryOptions,
} from "@/features/ai-assistant/queries";
import {
  embeddingRebuildSummaryQueryKeyFor,
  providerConfigurationListQueryKeyFor,
} from "@/features/ai-assistant/query-keys";
import { activateProviderConfiguration } from "@/features/ai-assistant/requests";
import { currentUserQueryOptions } from "@/features/auth/queries";

type DialogTarget = { mode: "add" } | { mode: "edit"; providerId: string };

export function VectorSettingsWorkspace() {
  const t = useTranslations("aiAssistant");
  const tVector = useTranslations("aiVectorSettings");
  const queryClient = useQueryClient();
  const currentUser = useQuery(currentUserQueryOptions());
  const accountId = currentUser.data?.id ?? "";
  const isAdmin = currentUser.data?.role === "admin";
  const readOnly = currentUser.data?.businessWritesAllowed === false;
  const [dialogTarget, setDialogTarget] = useState<DialogTarget | null>(null);
  const [switchTargetId, setSwitchTargetId] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<SettingsFeedback>(null);

  const providersQuery = useQuery({
    ...providerConfigurationListQueryOptions(accountId),
    enabled: Boolean(accountId) && isAdmin,
  });
  const summaryQuery = useQuery({
    ...embeddingRebuildSummaryQueryOptions(accountId),
    enabled: Boolean(accountId) && isAdmin,
  });

  const providers = (providersQuery.data?.items ?? []).filter(
    (provider) => provider.providerType === "embedding",
  );
  const currentDefault =
    providers.find((provider) => provider.isDefault) ?? null;
  const switchTarget = switchTargetId
    ? (providers.find((provider) => provider.id === switchTargetId) ?? null)
    : null;
  const dialogProvider =
    dialogTarget?.mode === "edit"
      ? (providers.find(
          (provider) => provider.id === dialogTarget.providerId,
        ) ?? null)
      : null;
  const eligibleArticleCount = summaryQuery.data?.eligibleArticleCount ?? null;

  const refreshList = async () => {
    if (!accountId) return;
    await queryClient.invalidateQueries({
      queryKey: providerConfigurationListQueryKeyFor(accountId),
    });
  };
  const refreshSummary = async () => {
    if (!accountId) return;
    await queryClient.invalidateQueries({
      queryKey: embeddingRebuildSummaryQueryKeyFor(accountId),
    });
  };

  const activation = useMutation({
    mutationFn: (provider: ProviderConfiguration) =>
      activateProviderConfiguration(clientEnv.NEXT_PUBLIC_API_URL, provider.id),
    onSuccess: async (result, provider) => {
      const previous = providers.find(
        (item) => item.id === result.previousProviderConfigurationId,
      );
      // The activation response is authoritative. A cached pre-switch count
      // can miss an article published before activation.
      const rebuildCount = result.embeddingRebuild?.totalArticles ?? 0;
      const rebuildExpected = rebuildCount > 0;
      const superseded = result.embeddingRebuild?.superseded === true;
      await Promise.all([refreshList(), refreshSummary()]);
      setSwitchTargetId(null);
      setSwitchError(null);

      if (superseded) {
        // Another switch became the default after this activation committed.
        // The refreshed server list, not the activation response's stale
        // default, decides what the UI presents as current. Only the Embedding
        // default applies here; the list also carries the Analysis default.
        const refreshed = queryClient.getQueryData<ProviderConfigurationList>(
          providerConfigurationListQueryKeyFor(accountId),
        );
        const currentEmbeddingDefaultId =
          refreshed?.defaults.embedding?.providerConfigurationId ?? null;
        const current = currentEmbeddingDefaultId
          ? (refreshed?.items.find(
              (item) =>
                item.providerType === "embedding" &&
                item.id === currentEmbeddingDefaultId,
            ) ?? null)
          : null;
        const targetIsCurrentAgain = current?.id === provider.id;
        setFeedback({
          tone: "success",
          title: t("defaultChangedSupersededTitle"),
          message: !current
            ? t("defaultChangedSupersededUnknownCurrentBody", {
                target: provider.displayName,
              })
            : targetIsCurrentAgain
              ? t("defaultChangedSupersededCurrentAgainBody", {
                  current: current.displayName,
                })
              : t("defaultChangedSupersededBody", {
                  target: provider.displayName,
                  current: current.displayName,
                }),
        });
        const focusTarget = current
          ? document.querySelector<HTMLElement>(
              `[data-provider-id="${current.id}"]`,
            )
          : document.querySelector<HTMLElement>("[data-add-provider]");
        window.setTimeout(() => focusTarget?.focus(), 0);
        return;
      }

      setFeedback({
        tone: "success",
        title: t("defaultChangedTitle"),
        message: rebuildExpected
          ? previous
            ? t("defaultChangedVectorRebuildBody", {
                target: provider.displayName,
                previous: previous.displayName,
                n: rebuildCount,
              })
            : t("defaultChangedVectorRebuildNoPreviousBody", {
                target: provider.displayName,
                n: rebuildCount,
              })
          : previous
            ? t("defaultChangedVectorEmptyBody", {
                target: provider.displayName,
                previous: previous.displayName,
              })
            : t("defaultChangedVectorEmptyNoPreviousBody", {
                target: provider.displayName,
              }),
      });
      const focusTarget = previous
        ? document.querySelector<HTMLElement>(
            `[data-edit-provider="${previous.id}"]`,
          )
        : document.querySelector<HTMLElement>("[data-add-provider]");
      window.setTimeout(() => focusTarget?.focus(), 0);
    },
    onError: (error) => {
      const mapped = mapProviderApiError(error, createProviderErrorCopy(t));
      setSwitchError(
        mapped.alert.title
          ? `${mapped.alert.title}: ${mapped.alert.body}`
          : mapped.alert.body,
      );
      if (mapped.refetchList) void refreshList();
    },
  });

  if (currentUser.isPending) {
    return (
      <main
        className={`${aiAssistantPageMainClass} inline-flex min-h-[200px] items-center gap-2.5 text-muted-foreground`}
        role="status"
      >
        <LoaderCircle aria-hidden className="animate-spin" size={20} />
        {t("loadingIdentity")}
      </main>
    );
  }

  if (currentUser.isError || !currentUser.data) {
    return (
      <SettingsPageLoadError
        body={t("identityLoadError")}
        onRetry={() => void currentUser.refetch()}
        retryLabel={t("retry")}
      />
    );
  }

  const header = (
    <SettingsPageHeader
      action={
        isAdmin ? (
          <Button
            className="h-9 border border-foreground bg-foreground px-3 text-[13px]! font-semibold! text-primary-foreground hover:bg-foreground/85"
            data-add-provider
            disabled={readOnly}
            onClick={() => setDialogTarget({ mode: "add" })}
            title={readOnly ? t("readOnlyBody") : undefined}
            type="button"
          >
            <Plus aria-hidden size={16} />
            {tVector("addButton")}
          </Button>
        ) : null
      }
      chips={
        <>
          <SettingsChip>
            <Layers aria-hidden size={12} />
            {tVector("compatibleChip")}
          </SettingsChip>
          <SettingsChip mono tone="muted">
            POST /embeddings
          </SettingsChip>
          <SettingsChip mono tone="accent">
            vector(1024)
          </SettingsChip>
          <SettingsChip>
            <Layers aria-hidden size={11} />
            {t("documentAndQuery")}
          </SettingsChip>
          <SettingsChip>
            <ShieldCheck aria-hidden size={11} />
            {tVector("adminChip")}
          </SettingsChip>
        </>
      }
      intro={tVector("intro")}
      title={tVector("title")}
    />
  );

  if (!isAdmin) {
    return (
      <main className={aiAssistantPageMainClass}>
        {header}
        <NoAccessPanel>
          <Link
            className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-input bg-card px-2.5 text-[13px] font-semibold text-[var(--ink-2)] no-underline transition-colors hover:bg-[var(--surface-2)] hover:text-foreground"
            href="/desk/tickets"
          >
            {t("backToTickets")}
          </Link>
        </NoAccessPanel>
      </main>
    );
  }

  const loadError = providersQuery.isError
    ? mapProviderLoadError(providersQuery.error, {
        sessionExpired: t("errors.sessionExpired"),
        forbidden: t("errors.forbidden"),
        network: t("errors.network"),
        generic: t("errors.generic"),
        title: tVector("loadErrorTitle"),
        body: tVector("loadErrorBody"),
      })
    : null;

  const summary = summaryQuery.data;
  const summaryStatus = summaryQuery.isPending
    ? "loading"
    : summaryQuery.isError || !summary
      ? "error"
      : summary.status;
  const summaryIndexText = (() => {
    if (summaryStatus === "loading") return tVector("indexLoadingBadge");
    if (summaryStatus === "error") return tVector("indexUnknownBadge");
    if (summaryStatus === "not_configured") return tVector("indexNotSetBadge");
    if (summaryStatus === "empty") return tVector("indexEmptyBadge");
    if (summaryStatus === "rebuilding") return tVector("indexRebuildingBadge");
    if (summaryStatus === "completed_with_failures") {
      return tVector("indexFailedBadge", {
        n: summary?.failedArticles ?? 0,
      });
    }
    return tVector("indexSearchableBadge");
  })();
  const summaryIndexTone =
    summaryStatus === "completed"
      ? "text-success"
      : summaryStatus === "completed_with_failures"
        ? "text-danger"
        : summaryStatus === "rebuilding"
          ? "text-accent-foreground"
          : "text-muted-foreground";

  return (
    <main className={aiAssistantPageMainClass}>
      {header}
      <SettingsAlert feedback={feedback} onDismiss={() => setFeedback(null)} />
      {readOnly ? <ReadOnlyBanner /> : null}

      <div className="grid items-start gap-4 min-[1121px]:grid-cols-[minmax(0,1fr)_330px]">
        <div className="grid min-w-0 gap-4">
          {providersQuery.data ? (
            <SummaryGrid>
              <SummaryCell label={tVector("summaryDefault")}>
                {currentDefault?.displayName ?? t("notSet")}
              </SummaryCell>
              <SummaryCell label={tVector("summarySaved")}>
                <span className="font-mono tabular-nums">
                  {providers.length}
                </span>
              </SummaryCell>
              <SummaryCell label={tVector("summaryIndex")} last>
                <span className={summaryIndexTone}>{summaryIndexText}</span>
              </SummaryCell>
            </SummaryGrid>
          ) : null}

          <ProviderListSection
            activationPendingId={null}
            addLabel={tVector("addButton")}
            currentDefault={currentDefault}
            emptyBody={tVector("emptyBody")}
            emptyTitle={tVector("emptyTitle")}
            id="ai-vector"
            isPending={providersQuery.isPending}
            listHint={tVector("listHint")}
            loadError={loadError}
            loadingText={tVector("loading")}
            onAdd={() => setDialogTarget({ mode: "add" })}
            onEdit={(provider) =>
              setDialogTarget({ mode: "edit", providerId: provider.id })
            }
            onRetry={() => void providersQuery.refetch()}
            onSetDefault={(provider) => {
              if (readOnly || provider.isDefault) return;
              setSwitchError(null);
              setSwitchTargetId(provider.id);
              // The confirmation must not rely on a cached impact count:
              // articles can be published between page load and the switch.
              void summaryQuery.refetch();
            }}
            providerType="embedding"
            providers={providers}
            readOnly={readOnly}
          />
        </div>
        <IndexAside
          isError={summaryQuery.isError}
          isPending={summaryQuery.isPending}
          onRetry={() => void summaryQuery.refetch()}
          summary={summary}
        />
      </div>

      <p className="mt-3.5 flex items-start gap-1.5 text-[12.5px] leading-normal text-muted-foreground">
        <Info aria-hidden className="mt-0.5 shrink-0" size={13} />
        <span>{tVector("footer")}</span>
      </p>

      <ProviderFormDialog
        onOpenChange={(open) => {
          if (!open) setDialogTarget(null);
        }}
        onRefreshList={refreshList}
        onSaved={async (saved, mode) => {
          const previousDefaultName = currentDefault?.displayName ?? null;
          await refreshList();
          setDialogTarget(null);
          setFeedback({
            tone: "success",
            title: mode === "add" ? t("savedTitle") : t("updatedTitle"),
            message:
              mode === "add"
                ? t("savedVectorBody", { name: saved.displayName })
                : previousDefaultName
                  ? t("updatedVectorBody", {
                      name: saved.displayName,
                      defaultName: previousDefaultName,
                    })
                  : t("updatedVectorNoDefaultBody", {
                      name: saved.displayName,
                    }),
          });
        }}
        open={dialogTarget !== null}
        provider={dialogProvider}
        providerType="embedding"
      />

      <VectorSwitchDialog
        currentDefault={currentDefault}
        eligibleArticleCount={eligibleArticleCount}
        errorMessage={switchError}
        onConfirm={() => {
          if (
            !switchTarget ||
            summaryQuery.isError ||
            summaryQuery.isPending ||
            summaryQuery.isFetching ||
            eligibleArticleCount === null
          ) {
            return;
          }
          setSwitchError(null);
          activation.mutate(switchTarget);
        }}
        onOpenChange={(open) => {
          if (!open && activation.isPending) return;
          if (!open) {
            setSwitchTargetId(null);
            setSwitchError(null);
          }
        }}
        open={switchTarget !== null}
        pending={activation.isPending}
        summaryError={summaryQuery.isError}
        summaryPending={summaryQuery.isPending || summaryQuery.isFetching}
        target={switchTarget}
      />
    </main>
  );
}
