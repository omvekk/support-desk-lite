"use client";

import type {
  AgentAccount,
  AgentAccountDisable,
  AgentAccountEnable,
  AgentAccountStatusFilter,
} from "@repo/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { clientEnv } from "@/config/env.client";
import {
  type AgentManagementErrorMessageKey,
  agentAccountActionErrorMessageKey,
} from "@/features/agents/agent-account-error-message";
import { agentAccountListRequest } from "@/features/agents/agent-account-list-request";
import { CreateAgentDialog } from "@/features/agents/components/create-agent-dialog";
import { DisableAgentDialog } from "@/features/agents/components/disable-agent-dialog";
import { EditAgentDialog } from "@/features/agents/components/edit-agent-dialog";
import { ResetAgentPasswordDialog } from "@/features/agents/components/reset-agent-password-dialog";
import {
  agentAccountListQueryKey,
  agentAccountListQueryOptions,
} from "@/features/agents/queries";
import { enableAgentAccount } from "@/features/agents/requests";
import { useAgentAccountListFilters } from "@/features/agents/use-agent-account-list-filters";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { invalidateTicketLists } from "@/features/tickets/query-keys";

const pageMainClass =
  "agent-management-main mx-auto w-full max-w-[1480px] min-w-0 flex-1 px-7 pt-[26px] pb-14 [@media(max-width:820px)]:px-4 [@media(max-width:820px)]:pt-5 [@media(max-width:820px)]:pb-[44px]";

const stateCardClass =
  "grid min-h-[200px] content-center justify-items-center gap-[9px] rounded-[14px] border border-border bg-card p-6 text-center shadow-3";

const statusFilterClass =
  "agent-account-status-filter cursor-pointer bg-clip-border gap-[7px] rounded-[7px] border-border bg-card px-2.5 text-[12.5px]! text-muted-foreground hover:border-input hover:bg-card hover:text-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-white aria-pressed:hover:border-foreground aria-pressed:hover:bg-foreground aria-pressed:hover:text-white";

const statusClass: Record<Exclude<AgentAccountStatusFilter, "all">, string> = {
  active: "border-accent-line bg-accent-soft text-accent-foreground",
  disabled: "border-status-closed-line bg-status-closed-soft text-closed",
};

const createdHighlightClass =
  "agent-account-created-highlight animate-agent-account-highlight motion-reduce:animate-[agent-account-highlight_0.01ms_ease-out_both]";

const skeletonRows = ["one", "two", "three", "four"] as const;

type AgentManagementFeedback = {
  kind: "created" | "updated" | "passwordReset" | "disabled" | "enabled";
  agent: AgentAccount;
  matchesCurrentFilters: boolean;
  releasedTicketCount?: number;
};

type AgentEnableFailure = {
  agentName: string;
  messageKey: AgentManagementErrorMessageKey;
};

function agentMatchesCurrentFilters(
  agent: AgentAccount,
  filters: { search: string; status: AgentAccountStatusFilter },
) {
  const search = filters.search.trim().toLocaleLowerCase();
  const matchesStatus =
    filters.status === "all" || agent.status === filters.status;
  const matchesSearch =
    search.length === 0 ||
    agent.name.toLocaleLowerCase().includes(search) ||
    agent.email.toLocaleLowerCase().includes(search);
  return matchesStatus && matchesSearch;
}

function AgentStatus({ status }: { status: AgentAccount["status"] }) {
  const t = useTranslations("agentManagement");
  return (
    <Badge
      className={`h-auto min-h-6 gap-1.5 rounded-full px-2 py-0 text-xs font-semibold whitespace-nowrap ${statusClass[status]}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {t(`status.${status}`)}
    </Badge>
  );
}

function AgentName({ agent }: { agent: AgentAccount }) {
  return (
    <span className="flex min-w-0 items-center gap-[9px]">
      <span
        aria-hidden="true"
        className="grid size-8 flex-none place-items-center rounded-full bg-avatar-agent text-[11px] font-semibold text-avatar-agent-ink"
      >
        {[...agent.name][0] ?? "?"}
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere] text-[13.5px] font-semibold text-foreground">
        {agent.name}
      </span>
    </span>
  );
}

function AgentAccountActions({
  agent,
  onEdit,
  onResetPassword,
  onDisable,
  onEnable,
  enabling,
  demoActionBlocked,
  placement,
}: {
  agent: AgentAccount;
  onEdit: (agent: AgentAccount) => void;
  onResetPassword: (agent: AgentAccount) => void;
  onDisable: (agent: AgentAccount) => void;
  onEnable: (agent: AgentAccount) => void;
  enabling: boolean;
  demoActionBlocked: boolean;
  placement: "desktop" | "mobile";
}) {
  const t = useTranslations("agentManagement");
  const actionButtonPadding = placement === "desktop" ? "px-1.5!" : "";
  const editButton = (
    <Button
      aria-label={`${t("actionButtons.edit")} ${agent.name}`}
      className={cn(
        "h-7 rounded-[6px]! px-2 text-[12px]! font-medium! text-secondary-foreground",
        actionButtonPadding,
      )}
      onClick={() => onEdit(agent)}
      size="sm"
      type="button"
      variant="ghost"
    >
      <Pencil aria-hidden size={13} />
      {t("actionButtons.edit")}
    </Button>
  );
  const passwordButton = (
    <Button
      aria-label={`${t("actionButtons.resetPassword")} ${agent.name}`}
      className={cn(
        "h-7 rounded-[6px]! px-2 text-[12px]! font-medium! text-secondary-foreground",
        actionButtonPadding,
      )}
      onClick={() => onResetPassword(agent)}
      size="sm"
      type="button"
      variant="ghost"
    >
      <KeyRound aria-hidden size={13} />
      {t("actionButtons.resetPassword")}
    </Button>
  );
  const statusButton =
    agent.status === "active" ? (
      <Button
        aria-label={`${t("actionButtons.disable")} ${agent.name}`}
        className={cn(
          "h-7 rounded-[6px]! px-2 text-[12px]! font-medium! text-danger transition-colors duration-[140ms] hover:bg-danger-soft hover:text-danger active:not-aria-[haspopup]:translate-y-0",
          actionButtonPadding,
        )}
        onClick={() => onDisable(agent)}
        size="sm"
        type="button"
        variant="ghost"
      >
        {t("actionButtons.disable")}
      </Button>
    ) : (
      <Button
        aria-label={`${t("actionButtons.enable")} ${agent.name}`}
        className={cn(
          "h-7 rounded-[6px]! px-2 text-[12px]! font-medium! text-accent-foreground",
          actionButtonPadding,
        )}
        disabled={enabling}
        onClick={() => onEnable(agent)}
        size="sm"
        type="button"
        variant="ghost"
      >
        {enabling ? (
          <LoaderCircle aria-hidden className="animate-spin" size={13} />
        ) : (
          <CheckCircle2 aria-hidden size={13} />
        )}
        {t(enabling ? "enable.submitting" : "actionButtons.enable")}
      </Button>
    );

  return (
    <div
      className={cn(
        "agent-account-actions flex flex-wrap gap-1",
        placement === "desktop" ? "items-center gap-0.5" : "justify-end",
      )}
    >
      {editButton}
      {placement === "desktop" ? passwordButton : statusButton}
      {placement === "desktop" ? statusButton : passwordButton}
      {demoActionBlocked ? (
        <span
          className="basis-full text-right text-[11.5px] leading-[1.4] text-danger"
          role="status"
        >
          {t("demoActionUnavailable")}
        </span>
      ) : null}
    </div>
  );
}

function AgentAccountRow({
  agent,
  highlighted,
  onEdit,
  onResetPassword,
  onDisable,
  onEnable,
  enabling,
  demoActionBlocked,
}: {
  agent: AgentAccount;
  highlighted: boolean;
  onEdit: (agent: AgentAccount) => void;
  onResetPassword: (agent: AgentAccount) => void;
  onDisable: (agent: AgentAccount) => void;
  onEnable: (agent: AgentAccount) => void;
  enabling: boolean;
  demoActionBlocked: boolean;
}) {
  return (
    <TableRow
      className={cn(
        "agent-account-row hover:bg-surface-raised",
        highlighted && createdHighlightClass,
      )}
    >
      <TableCell className="h-[68px] px-[14px] py-3">
        <AgentName agent={agent} />
      </TableCell>
      <TableCell className="h-[68px] px-[14px] py-3 text-[13px] leading-[1.5] whitespace-normal [overflow-wrap:anywhere] text-secondary-foreground">
        {agent.email}
      </TableCell>
      <TableCell className="h-[68px] px-[14px] py-3">
        <AgentStatus status={agent.status} />
      </TableCell>
      <TableCell className="h-[68px] px-[14px] py-3 text-[13px] text-muted-foreground">
        <AgentAccountActions
          agent={agent}
          enabling={enabling}
          onDisable={onDisable}
          onEdit={onEdit}
          onEnable={onEnable}
          onResetPassword={onResetPassword}
          demoActionBlocked={demoActionBlocked}
          placement="desktop"
        />
      </TableCell>
    </TableRow>
  );
}

function AgentAccountCard({
  agent,
  highlighted,
  onEdit,
  onResetPassword,
  onDisable,
  onEnable,
  enabling,
  demoActionBlocked,
}: {
  agent: AgentAccount;
  highlighted: boolean;
  onEdit: (agent: AgentAccount) => void;
  onResetPassword: (agent: AgentAccount) => void;
  onDisable: (agent: AgentAccount) => void;
  onEnable: (agent: AgentAccount) => void;
  enabling: boolean;
  demoActionBlocked: boolean;
}) {
  const t = useTranslations("agentManagement");
  return (
    <li
      className={cn(
        "agent-account-card grid min-w-0 gap-3 rounded-[12px] border border-border bg-card p-3.5 shadow-1",
        highlighted && createdHighlightClass,
      )}
    >
      <AgentName agent={agent} />
      <div className="grid min-w-0 gap-1">
        <span className="text-[11.5px] font-medium text-muted-foreground">
          {t("table.email")}
        </span>
        <span className="min-w-0 [overflow-wrap:anywhere] text-[13px] leading-[1.5] text-secondary-foreground">
          {agent.email}
        </span>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <span className="text-[11.5px] font-medium text-muted-foreground">
            {t("table.status")}
          </span>
          <AgentStatus status={agent.status} />
        </div>
        <div className="grid min-w-0 gap-1 justify-items-end">
          <span className="text-[11.5px] font-medium text-muted-foreground">
            {t("table.actions")}
          </span>
          <AgentAccountActions
            agent={agent}
            enabling={enabling}
            onDisable={onDisable}
            onEdit={onEdit}
            onEnable={onEnable}
            onResetPassword={onResetPassword}
            demoActionBlocked={demoActionBlocked}
            placement="mobile"
          />
        </div>
      </div>
    </li>
  );
}

function AgentListEmptyState({
  hasFilters,
  onClear,
}: {
  hasFilters: boolean;
  onClear: () => void;
}) {
  const t = useTranslations("agentManagement");
  return (
    <section className={cn(stateCardClass, "agent-management-empty")}>
      <span className="grid size-10 place-items-center rounded-[10px] bg-muted text-muted-foreground">
        <Users aria-hidden size={19} />
      </span>
      <h2 className="m-0 text-[15px] font-semibold text-foreground">
        {hasFilters ? t("noMatchesTitle") : t("emptyTitle")}
      </h2>
      <p className="m-0 max-w-[48ch] text-[13px] leading-[1.55] text-muted-foreground">
        {hasFilters ? t("noMatchesBody") : t("emptyBody")}
      </p>
      {hasFilters ? (
        <Button
          className="mt-1 min-h-[34px] rounded-[7px]! text-[12.5px]! font-medium!"
          onClick={onClear}
          type="button"
          variant="outline"
        >
          {t("clearFilters")}
        </Button>
      ) : null}
    </section>
  );
}

function AgentListLoading() {
  const t = useTranslations("agentManagement");
  return (
    <section
      aria-live="polite"
      className="agent-management-loading overflow-hidden rounded-[14px] border border-border bg-card shadow-3"
      role="status"
    >
      <div className="flex min-h-[46px] items-center gap-2 border-b border-line-soft px-[15px] text-[12.5px] text-muted-foreground">
        <LoaderCircle aria-hidden className="animate-spin" size={15} />
        {t("loading")}
      </div>
      <ul aria-hidden="true" className="m-0 grid list-none gap-0 p-0">
        {skeletonRows.map((row) => (
          <li
            className="flex min-h-[62px] animate-pulse items-center gap-3 border-b border-line-soft px-[15px] py-3 last:border-0"
            key={row}
          >
            <span className="size-8 rounded-full bg-muted" />
            <span className="h-3 w-28 rounded bg-muted" />
            <span className="ml-auto h-3 w-40 rounded bg-muted max-[620px]:hidden" />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AgentManagementWorkspace() {
  const t = useTranslations("agentManagement");
  const queryClient = useQueryClient();
  const currentUser = useQuery(currentUserQueryOptions());
  const user = currentUser.data;
  const identityKey = user ? `${user.id}:${user.role}` : null;
  const isAdmin = user?.role === "admin";
  const canReadAgentDirectory = isAdmin;
  const { filters, appliedFilters, updateFilters, clearFilters, canReset } =
    useAgentAccountListFilters(identityKey);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const request = useMemo(
    () => agentAccountListRequest(appliedFilters),
    [appliedFilters],
  );
  const accounts = useQuery({
    ...agentAccountListQueryOptions(user?.id ?? "", request),
    enabled: Boolean(user?.id) && canReadAgentDirectory,
  });
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentAccount | null>(null);
  const [passwordResetAgent, setPasswordResetAgent] =
    useState<AgentAccount | null>(null);
  const [disablingAgent, setDisablingAgent] = useState<AgentAccount | null>(
    null,
  );
  const [enablingAgentId, setEnablingAgentId] = useState<string | null>(null);
  const [demoEnableFeedbackAgentId, setDemoEnableFeedbackAgentId] = useState<
    string | null
  >(null);
  const [enableFailure, setEnableFailure] = useState<AgentEnableFailure | null>(
    null,
  );
  const [actionFeedback, setActionFeedback] =
    useState<AgentManagementFeedback | null>(null);
  const [highlightedAgentId, setHighlightedAgentId] = useState<string | null>(
    null,
  );
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (highlightTimer.current !== null) clearTimeout(highlightTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (
      !highlightedAgentId ||
      !accounts.data?.items.some((agent) => agent.id === highlightedAgentId)
    ) {
      return;
    }
    if (highlightTimer.current !== null) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => {
      setHighlightedAgentId(null);
      highlightTimer.current = null;
    }, 2000);
  }, [accounts.data, highlightedAgentId]);

  async function handleAgentCreated(agent: AgentAccount) {
    clearFilters();
    setActionFeedback({
      kind: "created",
      agent,
      matchesCurrentFilters: true,
    });
    setHighlightedAgentId(agent.id);
    if (user?.id) {
      await queryClient.invalidateQueries({
        queryKey: [...agentAccountListQueryKey, user.id],
      });
    }
  }

  async function handleAgentUpdated(agent: AgentAccount) {
    setActionFeedback({
      kind: "updated",
      agent,
      matchesCurrentFilters: agentMatchesCurrentFilters(
        agent,
        filtersRef.current,
      ),
    });
    if (user?.id) {
      await queryClient.invalidateQueries({
        queryKey: [...agentAccountListQueryKey, user.id],
      });
    }
  }

  async function handleAgentPasswordReset(agent: AgentAccount) {
    setActionFeedback({
      kind: "passwordReset",
      agent,
      matchesCurrentFilters: agentMatchesCurrentFilters(
        agent,
        filtersRef.current,
      ),
    });
    if (user?.id) {
      await queryClient.invalidateQueries({
        queryKey: [...agentAccountListQueryKey, user.id],
      });
    }
  }

  async function refreshAccountAndTicketLists() {
    if (!user?.id) return;
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: [...agentAccountListQueryKey, user.id],
      }),
      invalidateTicketLists(queryClient, user.id),
    ]);
  }

  async function handleAgentDisabled(result: AgentAccountDisable) {
    const agent = disablingAgent;
    if (!agent) return;
    setActionFeedback({
      kind: "disabled",
      agent,
      releasedTicketCount: result.releasedTicketCount,
      matchesCurrentFilters: agentMatchesCurrentFilters(
        { ...agent, status: "disabled" },
        filtersRef.current,
      ),
    });
    await refreshAccountAndTicketLists();
  }

  async function handleAgentEnabled(agent: AgentAccount) {
    if (!user?.businessWritesAllowed) {
      setDemoEnableFeedbackAgentId(agent.id);
      return;
    }
    setDemoEnableFeedbackAgentId(null);
    if (enablingAgentId !== null) return;
    setEnablingAgentId(agent.id);
    setEnableFailure(null);
    setActionFeedback(null);
    try {
      const result: AgentAccountEnable = await enableAgentAccount(
        clientEnv.NEXT_PUBLIC_API_URL,
        agent.id,
      );
      const enabledAgent = { ...agent, status: result.status };
      setActionFeedback({
        kind: "enabled",
        agent: enabledAgent,
        matchesCurrentFilters: agentMatchesCurrentFilters(
          enabledAgent,
          filtersRef.current,
        ),
      });
      if (user?.id) {
        await queryClient.invalidateQueries({
          queryKey: [...agentAccountListQueryKey, user.id],
        });
      }
    } catch (cause) {
      const messageKey = agentAccountActionErrorMessageKey(cause, {
        fallback: "errors.enableGeneric",
        forbidden: "errors.enableForbidden",
        network: "errors.enableNetwork",
      });
      setEnableFailure({ agentName: agent.name, messageKey });
      if (user?.id) {
        await queryClient.invalidateQueries({
          queryKey: [...agentAccountListQueryKey, user.id],
        });
      }
    } finally {
      setEnablingAgentId(null);
    }
  }

  if (currentUser.isPending) {
    return (
      <main className={pageMainClass}>
        <AgentListLoading />
      </main>
    );
  }

  if (!user || !isAdmin) {
    return (
      <main className={pageMainClass}>
        <section className="agent-management-forbidden grid min-h-[200px] content-center justify-items-center gap-2 rounded-[14px] border border-border bg-card p-6 text-center">
          <h1 className="m-0 text-[15px] font-semibold text-foreground">
            {t("noAccessTitle")}
          </h1>
          <p className="m-0 max-w-[48ch] text-[13.5px] leading-[1.55] text-muted-foreground">
            {t("noAccessBody")}
          </p>
        </section>
      </main>
    );
  }

  const list = accounts.data?.items ?? [];
  const hasFilters =
    filters.status !== "all" || filters.search.trim().length > 0;
  const statusOptions: AgentAccountStatusFilter[] = [
    "all",
    "active",
    "disabled",
  ];

  return (
    <main className={pageMainClass}>
      <header className="mb-[18px] flex flex-wrap items-end justify-between gap-3.5 max-[620px]:items-start">
        <div className="min-w-0">
          <h1 className="agent-management-heading text-[clamp(22px,2.4vw,28px)] font-semibold leading-[1.25] tracking-[-0.018em] text-foreground">
            {t("title")}
          </h1>
          <p className="mt-[5px] text-[13.5px] leading-normal text-muted-foreground">
            {t("intro")}
          </p>
        </div>
        <Button
          className="agent-account-add h-[38px] shrink-0 rounded-[7px]! border border-foreground bg-foreground px-3 text-[13px]! font-semibold! text-primary-foreground hover:bg-foreground/85 max-[620px]:w-full"
          onClick={() => setCreateDialogOpen(true)}
          type="button"
        >
          <Plus aria-hidden size={15} />
          {t("addButton")}
        </Button>
      </header>

      {enableFailure ? (
        <section
          aria-live="assertive"
          className="agent-enable-error mb-4 rounded-[9px] border border-danger-line bg-danger-soft px-3.5 py-3 text-[12.5px] leading-[1.55] text-danger"
          role="alert"
        >
          <strong className="block font-semibold">
            {t("enable.failureTitle", { name: enableFailure.agentName })}
          </strong>
          <p className="m-0 mt-0.5">{t(enableFailure.messageKey)}</p>
        </section>
      ) : null}

      {actionFeedback ? (
        <section
          aria-live="polite"
          className="agent-account-action-feedback mb-4 flex items-start justify-between gap-3 rounded-[9px] border border-success-line bg-success-soft px-3.5 py-3 text-[12.5px] leading-[1.55] text-success"
          role="status"
        >
          <div>
            <strong className="block font-semibold">
              {t(`${actionFeedback.kind}Title`)}
            </strong>
            <p className="m-0 mt-0.5">
              {actionFeedback.kind === "disabled"
                ? t(
                    actionFeedback.matchesCurrentFilters
                      ? "disable.successBody"
                      : "disable.successFilteredBody",
                    {
                      name: actionFeedback.agent.name,
                      count: actionFeedback.releasedTicketCount ?? 0,
                    },
                  )
                : actionFeedback.kind === "enabled"
                  ? t(
                      actionFeedback.matchesCurrentFilters
                        ? "enable.successBody"
                        : "enable.successFilteredBody",
                      { name: actionFeedback.agent.name },
                    )
                  : t(
                      actionFeedback.kind === "created"
                        ? "createdBody"
                        : actionFeedback.kind === "updated"
                          ? actionFeedback.matchesCurrentFilters
                            ? "updatedBody"
                            : "updatedFilteredBody"
                          : "passwordResetBody",
                      { name: actionFeedback.agent.name },
                    )}
            </p>
            {actionFeedback.kind === "disabled" ? (
              <Link
                className="mt-2 inline-flex min-h-8 items-center rounded-[6px] border border-success-line px-2.5 font-semibold text-success no-underline hover:bg-success/5"
                href="/desk/tickets?assigneeId=unassigned"
              >
                {t("disable.openUnassigned")}
              </Link>
            ) : null}
            {actionFeedback.kind === "enabled" &&
            !actionFeedback.matchesCurrentFilters ? (
              <Button
                className="mt-2 min-h-8 rounded-[6px]! border-success-line px-2.5 text-[12px]! font-semibold! text-success"
                onClick={() => updateFilters({ status: "active" })}
                type="button"
                variant="outline"
              >
                {t("enable.openActive")}
              </Button>
            ) : null}
          </div>
          <Button
            aria-label={t("dismissFeedback")}
            className="-mt-1 -mr-1 size-7 text-success"
            onClick={() => setActionFeedback(null)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <span aria-hidden="true">×</span>
          </Button>
        </section>
      ) : null}

      <div className="mb-3 flex min-w-0 flex-wrap items-center gap-2.5">
        <div className="relative min-w-0 flex-[1_1_320px] max-w-[520px]">
          <label className="sr-only" htmlFor="agent-account-search">
            {t("searchLabel")}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
            size={15}
          />
          <Input
            autoComplete="off"
            className="agent-account-search min-h-[38px] w-full rounded-[7px] border border-input bg-card py-0 pr-2.5 pl-8 text-[13px]! text-secondary-foreground focus:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/[0.11] focus:outline-none!"
            id="agent-account-search"
            onChange={(event) =>
              updateFilters({ search: event.currentTarget.value })
            }
            placeholder={t("searchPlaceholder")}
            type="search"
            value={filters.search}
          />
        </div>
        <Button
          className="agent-account-reset h-[38px] shrink-0 rounded-[7px]! border-input bg-card px-2.5 text-[13px]! font-medium! text-secondary-foreground hover:bg-secondary disabled:opacity-50"
          disabled={!canReset}
          onClick={clearFilters}
          type="button"
          variant="outline"
        >
          {t("reset")}
        </Button>
      </div>

      <fieldset className="m-0 mb-[14px] flex min-w-0 flex-wrap gap-1.5 border-0 p-0">
        <legend className="sr-only">{t("statusFilterLabel")}</legend>
        {statusOptions.map((status) => (
          <Button
            aria-pressed={filters.status === status}
            className={statusFilterClass}
            key={status}
            onClick={() => updateFilters({ status })}
            type="button"
            variant="outline"
          >
            {t(`filters.${status}`)}
          </Button>
        ))}
      </fieldset>

      {accounts.isError ? (
        <section className={cn(stateCardClass, "agent-management-error")}>
          <span className="grid size-10 place-items-center rounded-[10px] bg-danger-soft text-danger">
            <AlertTriangle aria-hidden size={19} />
          </span>
          <h2 className="m-0 text-[15px] font-semibold text-foreground">
            {t("errorTitle")}
          </h2>
          <p
            className="m-0 max-w-[48ch] text-[13px] leading-[1.55] text-muted-foreground"
            role="alert"
          >
            {t("errorBody")}
          </p>
          <Button
            className="mt-1 min-h-[34px] rounded-[7px]! text-[12.5px]! font-medium!"
            onClick={() => void accounts.refetch()}
            type="button"
            variant="outline"
          >
            <RefreshCw aria-hidden size={13} />
            {t("retry")}
          </Button>
        </section>
      ) : accounts.isPending ? (
        <AgentListLoading />
      ) : list.length === 0 ? (
        <AgentListEmptyState hasFilters={hasFilters} onClear={clearFilters} />
      ) : (
        <>
          <div
            aria-busy={accounts.isFetching}
            className="agent-account-table hidden overflow-hidden rounded-[14px] border border-border bg-card shadow-3 aria-busy:pointer-events-none aria-busy:opacity-[0.72] min-[821px]:block"
          >
            <Table className="table-fixed border-collapse">
              <colgroup>
                <col className="w-[28%]" />
                <col className="w-[36%]" />
                <col className="w-[14%]" />
                <col className="w-[22%]" />
              </colgroup>
              <TableHeader className="bg-surface-raised">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="h-10 px-[14px] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {t("table.name")}
                  </TableHead>
                  <TableHead className="h-10 px-[14px] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {t("table.email")}
                  </TableHead>
                  <TableHead className="h-10 px-[14px] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {t("table.status")}
                  </TableHead>
                  <TableHead className="h-10 px-[14px] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {t("table.actions")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((agent) => (
                  <AgentAccountRow
                    agent={agent}
                    highlighted={highlightedAgentId === agent.id}
                    key={agent.id}
                    onEdit={setEditingAgent}
                    onDisable={setDisablingAgent}
                    onEnable={(agent) => void handleAgentEnabled(agent)}
                    enabling={enablingAgentId === agent.id}
                    demoActionBlocked={demoEnableFeedbackAgentId === agent.id}
                    onResetPassword={setPasswordResetAgent}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
          <ul
            aria-busy={accounts.isFetching}
            className="agent-account-mobile m-0 grid min-w-0 list-none gap-2 p-0 aria-busy:pointer-events-none aria-busy:opacity-[0.72] min-[821px]:hidden"
          >
            {list.map((agent) => (
              <AgentAccountCard
                agent={agent}
                highlighted={highlightedAgentId === agent.id}
                key={agent.id}
                onEdit={setEditingAgent}
                onDisable={setDisablingAgent}
                onEnable={(agent) => void handleAgentEnabled(agent)}
                enabling={enablingAgentId === agent.id}
                demoActionBlocked={demoEnableFeedbackAgentId === agent.id}
                onResetPassword={setPasswordResetAgent}
              />
            ))}
          </ul>
        </>
      )}
      <CreateAgentDialog
        businessWritesAllowed={user.businessWritesAllowed}
        onCreated={handleAgentCreated}
        onOpenChange={setCreateDialogOpen}
        open={createDialogOpen}
      />
      <EditAgentDialog
        agent={editingAgent}
        businessWritesAllowed={user.businessWritesAllowed}
        onOpenChange={(open) => {
          if (!open) setEditingAgent(null);
        }}
        onUpdated={handleAgentUpdated}
        open={editingAgent !== null}
      />
      <ResetAgentPasswordDialog
        agent={passwordResetAgent}
        businessWritesAllowed={user.businessWritesAllowed}
        onOpenChange={(open) => {
          if (!open) setPasswordResetAgent(null);
        }}
        onReset={handleAgentPasswordReset}
        open={passwordResetAgent !== null}
      />
      <DisableAgentDialog
        agent={disablingAgent}
        businessWritesAllowed={user.businessWritesAllowed}
        onDisabled={handleAgentDisabled}
        onNetworkError={refreshAccountAndTicketLists}
        onOpenChange={(open) => {
          if (!open) setDisablingAgent(null);
        }}
      />
    </main>
  );
}
