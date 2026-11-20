"use client";

import type { ProviderConfiguration } from "@repo/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info, LoaderCircle, Plus, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { clientEnv } from "@/config/env.client";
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
import {
  mapProviderApiError,
  mapProviderLoadError,
} from "@/features/ai-assistant/errors";
import { aiAssistantPageMainClass } from "@/features/ai-assistant/page-classes";
import { providerConfigurationListQueryOptions } from "@/features/ai-assistant/queries";
import { providerConfigurationListQueryKeyFor } from "@/features/ai-assistant/query-keys";
import { activateProviderConfiguration } from "@/features/ai-assistant/requests";
import { currentUserQueryOptions } from "@/features/auth/queries";

type DialogTarget = { mode: "add" } | { mode: "edit"; providerId: string };

export function AnalysisSettingsWorkspace() {
  const t = useTranslations("aiAssistant");
  const tAnalysis = useTranslations("aiAnalysisSettings");
  const queryClient = useQueryClient();
  const currentUser = useQuery(currentUserQueryOptions());
  const accountId = currentUser.data?.id ?? "";
  const isAdmin = currentUser.data?.role === "admin";
  const readOnly = currentUser.data?.businessWritesAllowed === false;
  const [dialogTarget, setDialogTarget] = useState<DialogTarget | null>(null);
  const [feedback, setFeedback] = useState<SettingsFeedback>(null);
  const [pendingDefaultId, setPendingDefaultId] = useState<string | null>(null);

  const providersQuery = useQuery({
    ...providerConfigurationListQueryOptions(accountId),
    enabled: Boolean(accountId) && isAdmin,
  });

  const providers = (providersQuery.data?.items ?? []).filter(
    (provider) => provider.providerType === "analysis",
  );
  const currentDefault =
    providers.find((provider) => provider.isDefault) ?? null;
  const dialogProvider =
    dialogTarget?.mode === "edit"
      ? (providers.find(
          (provider) => provider.id === dialogTarget.providerId,
        ) ?? null)
      : null;

  const refreshList = async () => {
    if (!accountId) return;
    await queryClient.invalidateQueries({
      queryKey: providerConfigurationListQueryKeyFor(accountId),
    });
  };

  const activation = useMutation({
    mutationFn: (provider: ProviderConfiguration) =>
      activateProviderConfiguration(clientEnv.NEXT_PUBLIC_API_URL, provider.id),
    onSuccess: async (result, provider) => {
      const previous = providers.find(
        (item) => item.id === result.previousProviderConfigurationId,
      );
      await refreshList();
      setFeedback({
        tone: "success",
        title: t("defaultChangedTitle"),
        message: previous
          ? t("defaultChangedAnalysisBody", {
              target: provider.displayName,
              previous: previous.displayName,
            })
          : t("defaultChangedAnalysisNoPreviousBody", {
              target: provider.displayName,
            }),
      });
      setPendingDefaultId(null);
      if (previous) {
        window.setTimeout(() => {
          document
            .querySelector<HTMLElement>(`[data-edit-provider="${previous.id}"]`)
            ?.focus();
        }, 0);
      }
    },
    onError: (error) => {
      const mapped = mapProviderApiError(error, {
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
      });
      setFeedback({
        tone: "error",
        ...(mapped.alert.title ? { title: mapped.alert.title } : {}),
        message: mapped.alert.body,
      });
      setPendingDefaultId(null);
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
            disabled={readOnly}
            onClick={() => setDialogTarget({ mode: "add" })}
            title={readOnly ? t("readOnlyBody") : undefined}
            type="button"
          >
            <Plus aria-hidden size={16} />
            {tAnalysis("addButton")}
          </Button>
        ) : null
      }
      chips={
        <>
          <SettingsChip>
            <Sparkles aria-hidden size={12} />
            {tAnalysis("compatibleChip")}
          </SettingsChip>
          <SettingsChip mono tone="muted">
            POST /chat/completions
          </SettingsChip>
          <SettingsChip>
            <ShieldCheck aria-hidden size={11} />
            {tAnalysis("adminChip")}
          </SettingsChip>
        </>
      }
      intro={tAnalysis("intro")}
      title={tAnalysis("title")}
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
        title: tAnalysis("loadErrorTitle"),
        body: tAnalysis("loadErrorBody"),
      })
    : null;

  return (
    <main className={aiAssistantPageMainClass}>
      {header}
      <SettingsAlert feedback={feedback} onDismiss={() => setFeedback(null)} />
      {readOnly ? <ReadOnlyBanner /> : null}

      {providersQuery.data ? (
        <SummaryGrid>
          <SummaryCell label={tAnalysis("summaryDefault")}>
            {currentDefault?.displayName ?? t("notSet")}
          </SummaryCell>
          <SummaryCell label={tAnalysis("summarySaved")}>
            <span className="font-mono tabular-nums">{providers.length}</span>
          </SummaryCell>
          <SummaryCell label={tAnalysis("summaryScope")} last>
            {tAnalysis("summaryScopeValue")}
          </SummaryCell>
        </SummaryGrid>
      ) : null}

      <ProviderListSection
        activationPendingId={pendingDefaultId}
        addLabel={tAnalysis("addButton")}
        currentDefault={currentDefault}
        emptyBody={tAnalysis("emptyBody")}
        emptyTitle={tAnalysis("emptyTitle")}
        id="ai-analysis"
        isPending={providersQuery.isPending}
        listHint={tAnalysis("listHint")}
        loadError={loadError}
        loadingText={tAnalysis("loading")}
        onAdd={() => setDialogTarget({ mode: "add" })}
        onEdit={(provider) =>
          setDialogTarget({ mode: "edit", providerId: provider.id })
        }
        onRetry={() => void providersQuery.refetch()}
        onSetDefault={(provider) => {
          if (readOnly || provider.isDefault) return;
          setPendingDefaultId(provider.id);
          activation.mutate(provider);
        }}
        providerType="analysis"
        providers={providers}
        readOnly={readOnly}
      />

      <p className="mt-3.5 flex items-start gap-1.5 text-[12.5px] leading-normal text-muted-foreground">
        <Info aria-hidden className="mt-0.5 shrink-0" size={13} />
        <span>{tAnalysis("footer")}</span>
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
                ? t("savedAnalysisBody", { name: saved.displayName })
                : previousDefaultName
                  ? t("updatedAnalysisBody", {
                      name: saved.displayName,
                      defaultName: previousDefaultName,
                    })
                  : t("updatedAnalysisNoDefaultBody", {
                      name: saved.displayName,
                    }),
          });
        }}
        open={dialogTarget !== null}
        provider={dialogProvider}
        providerType="analysis"
      />
    </main>
  );
}
