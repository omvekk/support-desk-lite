"use client";

import type { AgentAccount, AgentAccountDisable } from "@repo/contracts";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, LoaderCircle, X } from "lucide-react";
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
      <DialogContent className="top-1/2! left-[50vw]! w-[min(460px,calc(100vw-2rem))]! -translate-x-1/2! -translate-y-1/2! rounded-[14px]! p-0! max-h-[min(90dvh,820px)]!">
        <div className="grid gap-0">
          <header className="flex items-start gap-3 border-b border-line-soft px-5 py-4">
            <div className="grid size-9 shrink-0 place-items-center rounded-[9px] bg-danger-soft text-danger">
              <AlertTriangle aria-hidden size={17} />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle>{t("disable.title")}</DialogTitle>
              <DialogDescription>
                {t("disable.description", { name: agent?.name ?? "" })}
              </DialogDescription>
            </div>
            <Button
              aria-label={t("close")}
              className="size-8 shrink-0 text-muted-foreground"
              disabled={saving}
              onClick={dismiss}
              size="icon"
              type="button"
              variant="ghost"
            >
              <X aria-hidden size={17} />
            </Button>
          </header>

          <div className="grid gap-3 px-5 py-4">
            <div className="rounded-[9px] border border-danger-line bg-danger-soft px-3.5 py-3 text-[12.5px] leading-[1.55] text-danger">
              <strong className="block font-semibold">
                {t("disable.impactTitle")}
              </strong>
              <p className="m-0 mt-1">{t("disable.impactBody")}</p>
            </div>
            {errorMessage ? (
              <DialogError ref={alertRef} tabIndex={-1}>
                {errorMessage}
              </DialogError>
            ) : null}
          </div>

          <DialogFooter className="mt-0 border-t border-line-soft px-5 py-3.5">
            <Button
              className="min-h-9 rounded-[7px]! px-3 text-[12.5px]! font-medium!"
              disabled={saving}
              onClick={dismiss}
              type="button"
              variant="outline"
            >
              {t("cancel")}
            </Button>
            <Button
              className="min-h-9 rounded-[7px]! px-3 text-[12.5px]! font-semibold!"
              disabled={saving}
              onClick={() => void submit()}
              type="button"
              variant="destructive"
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
