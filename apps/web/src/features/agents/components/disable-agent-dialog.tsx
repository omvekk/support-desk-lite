"use client";

import type { AgentAccount, AgentAccountDisable } from "@repo/contracts";
import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogError,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { clientEnv } from "@/config/env.client";
import { agentAccountActionErrorMessageKey } from "@/features/agents/agent-account-error-message";
import { disableAgentAccount } from "@/features/agents/requests";
import { ApiNetworkError } from "@/lib/api/http-client";

export function DisableAgentDialog({
  agent,
  businessWritesAllowed,
  onOpenChange,
  onDisabled,
  onNetworkError,
}: {
  agent: AgentAccount | null;
  businessWritesAllowed: boolean;
  onOpenChange: (open: boolean) => void;
  onDisabled: (result: AgentAccountDisable) => void | Promise<void>;
  onNetworkError: () => void | Promise<void>;
}) {
  const t = useTranslations("agentManagement");
  const alertRef = useRef<HTMLParagraphElement>(null);
  const [demoBlocked, setDemoBlocked] = useState(false);
  const mutation = useMutation({
    mutationFn: () => {
      if (!agent) throw new Error("No Agent is selected for disablement");
      return disableAgentAccount(clientEnv.NEXT_PUBLIC_API_URL, agent.id);
    },
  });
  const resetMutation = mutation.reset;
  const saving = mutation.isPending;
  const error = mutation.error;

  useEffect(() => {
    if (!agent) return;
    resetMutation();
    setDemoBlocked(false);
  }, [agent, resetMutation]);

  useEffect(() => {
    if (error || demoBlocked) alertRef.current?.focus();
  }, [demoBlocked, error]);

  function dismiss() {
    if (saving) return;
    resetMutation();
    onOpenChange(false);
  }

  async function submit() {
    if (!businessWritesAllowed) {
      setDemoBlocked(true);
      return;
    }
    try {
      const result = await mutation.mutateAsync();
      await onDisabled(result);
      onOpenChange(false);
    } catch (cause) {
      if (cause instanceof ApiNetworkError) await onNetworkError();
    }
  }

  const errorMessage = demoBlocked
    ? t("demoActionUnavailable")
    : error
      ? t(
          agentAccountActionErrorMessageKey(error, {
            fallback: "errors.disableGeneric",
            forbidden: "errors.disableForbidden",
            network: "errors.disableNetwork",
          }),
        )
      : undefined;

  return (
    <Dialog
      dismissOnEscape={!saving}
      onOpenChange={(open) => {
        if (!open) dismiss();
        else onOpenChange(true);
      }}
      open={agent !== null}
    >
      <DialogContent
        backdropClassName="bg-[var(--drawer-scrim)]"
        className="top-1/2! left-[50vw]! w-[min(92vw,460px)]! -translate-x-1/2! -translate-y-1/2! rounded-[14px]! p-0! max-h-[min(90vh,820px)]!"
      >
        <div className="grid gap-0">
          <header className="flex items-start gap-3 border-b border-line-soft px-5 py-4">
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-[16px] leading-[1.35]">
                {t("disable.title")}
              </DialogTitle>
              <DialogDescription className="mt-1 text-[12.5px] leading-[1.55]">
                {t("disable.description")}
              </DialogDescription>
            </div>
            <Button
              aria-label={t("close")}
              className="size-8 shrink-0 rounded-[7px]! text-muted-foreground hover:bg-muted hover:text-foreground"
              disabled={saving}
              onClick={dismiss}
              size="icon"
              type="button"
              variant="ghost"
            >
              <X aria-hidden size={16} />
            </Button>
          </header>

          <div className="grid gap-3.5 px-5 py-4">
            {errorMessage ? (
              <DialogError ref={alertRef} tabIndex={-1}>
                {errorMessage}
              </DialogError>
            ) : null}
            <div className="flex min-w-0 items-center gap-2.5 rounded-[9px] border border-border bg-secondary px-3 py-2.5">
              <span
                aria-hidden="true"
                className="grid size-8 flex-none place-items-center rounded-full bg-avatar-agent text-[11px] font-semibold text-avatar-agent-ink"
              >
                {[...(agent?.name ?? "")][0] ?? "?"}
              </span>
              <span className="grid min-w-0 gap-0.5">
                <span className="overflow-hidden text-ellipsis whitespace-nowrap text-[13.5px] font-semibold text-foreground">
                  {agent?.name}
                </span>
                <span className="overflow-hidden text-ellipsis whitespace-nowrap text-[11.5px] text-muted-foreground">
                  {agent?.email}
                </span>
              </span>
            </div>
            <p className="m-0 text-[13px] leading-[1.65] text-secondary-foreground">
              {t("disable.impactBody", { name: agent?.name ?? "" })}
            </p>
          </div>

          <DialogFooter className="mt-0 border-t border-line-soft bg-secondary px-5 py-3.5">
            <Button
              className="min-h-[36px] rounded-[7px]! border-input! bg-card! px-3 text-[12.5px]! font-medium! text-secondary-foreground! transition-colors hover:bg-secondary! hover:text-foreground! active:not-aria-[haspopup]:translate-y-0"
              disabled={saving}
              onClick={dismiss}
              type="button"
              variant="ghost"
            >
              {t("cancel")}
            </Button>
            <Button
              className="min-h-[36px] rounded-[7px]! border-danger! bg-danger! px-3.5 text-[12.5px]! font-semibold! text-white! transition-colors hover:border-[color-mix(in_srgb,var(--red)_88%,black)]! hover:bg-[color-mix(in_srgb,var(--red)_88%,black)]! active:not-aria-[haspopup]:translate-y-0 disabled:cursor-wait disabled:opacity-70"
              disabled={saving}
              onClick={() => void submit()}
              type="button"
              variant="ghost"
            >
              {saving ? (
                <LoaderCircle aria-hidden className="animate-spin" size={14} />
              ) : null}
              {t(saving ? "disable.submitting" : "disable.confirm")}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
