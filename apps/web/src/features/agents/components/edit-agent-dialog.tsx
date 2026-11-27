"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { AgentAccount } from "@repo/contracts";
import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { clientEnv } from "@/config/env.client";
import type { AgentAccountEditFormValues } from "@/features/agents/agent-account-edit-form";
import {
  agentAccountEditFieldErrors,
  agentAccountEditFormSchema,
} from "@/features/agents/agent-account-edit-form";
import { agentAccountActionErrorMessageKey } from "@/features/agents/agent-account-error-message";
import { updateAgentAccount } from "@/features/agents/requests";
import { ApiHttpError } from "@/lib/api/http-client";

const fieldLabelClass =
  "text-[12.5px] font-semibold leading-[1.4] text-secondary-foreground";
const fieldInputClass =
  "h-10 rounded-[8px] border-input px-[11px] text-[13.5px]! hover:border-[var(--login-input-hover)] focus-visible:border-primary focus-visible:outline-none! focus-visible:ring-3 focus-visible:ring-ring/[0.12] aria-invalid:border-danger";
const fieldErrorClass = "m-0 text-[11.5px] leading-[1.45] text-danger";

function fieldErrorMessage(
  message: string | undefined,
  t: ReturnType<typeof useTranslations>,
) {
  switch (message) {
    case agentAccountEditFieldErrors.nameRequired:
      return t("validation.nameRequired");
    case agentAccountEditFieldErrors.nameTooLong:
      return t("validation.nameTooLong");
    case agentAccountEditFieldErrors.emailInvalid:
      return t("validation.emailInvalid");
    case "emailInUse":
      return t("errors.emailInUse");
    default:
      return undefined;
  }
}

export function EditAgentDialog({
  agent,
  businessWritesAllowed,
  onOpenChange,
  onUpdated,
  open,
}: {
  agent: AgentAccount | null;
  businessWritesAllowed: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (agent: AgentAccount) => void | Promise<void>;
  open: boolean;
}) {
  const t = useTranslations("agentManagement");
  const alertRef = useRef<HTMLDivElement>(null);
  const [demoBlocked, setDemoBlocked] = useState(false);
  const form = useForm<AgentAccountEditFormValues>({
    resolver: zodResolver(agentAccountEditFormSchema),
    mode: "onSubmit",
    defaultValues: { name: "", email: "" },
  });
  const mutation = useMutation({
    mutationFn: (values: AgentAccountEditFormValues) => {
      if (!agent) throw new Error("No Agent is selected for editing");
      return updateAgentAccount(
        clientEnv.NEXT_PUBLIC_API_URL,
        agent.id,
        values,
      );
    },
  });
  const resetMutation = mutation.reset;
  const saving = mutation.isPending;
  const alert = mutation.error;

  useEffect(() => {
    if (!open || !agent) return;
    form.reset({ name: agent.name, email: agent.email });
    resetMutation();
    setDemoBlocked(false);
  }, [agent, form, open, resetMutation]);

  useEffect(() => {
    if (alert || demoBlocked) alertRef.current?.focus();
  }, [alert, demoBlocked]);

  function dismiss() {
    if (saving) return;
    form.reset({ name: "", email: "" });
    resetMutation();
    setDemoBlocked(false);
    onOpenChange(false);
  }

  async function submit(values: AgentAccountEditFormValues) {
    setDemoBlocked(false);
    form.clearErrors();
    try {
      const updated = await mutation.mutateAsync(values);
      await onUpdated(updated);
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiHttpError && error.status === 409) {
        form.setError("email", { type: "server", message: "emailInUse" });
      }
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!businessWritesAllowed) {
      setDemoBlocked(true);
      return;
    }
    void form.handleSubmit(submit)(event);
  }

  const nameError = fieldErrorMessage(form.formState.errors.name?.message, t);
  const emailError = fieldErrorMessage(form.formState.errors.email?.message, t);
  const alertMessage = demoBlocked
    ? t("demoActionUnavailable")
    : alert
      ? t(
          agentAccountActionErrorMessageKey(alert, {
            fallback: "errors.updateGeneric",
            conflict: "errors.emailInUse",
          }),
        )
      : undefined;

  return (
    <Dialog
      dismissOnEscape={!saving}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) dismiss();
        else onOpenChange(true);
      }}
      open={open}
    >
      <DialogContent
        className="top-1/2! left-[50vw]! w-[min(520px,calc(100vw-2rem))]! -translate-x-1/2! -translate-y-1/2! rounded-[14px]! p-0! max-h-[min(90dvh,820px)]!"
        initialFocus={() => document.getElementById("agent-edit-name")}
      >
        <form className="grid gap-0" noValidate onSubmit={handleFormSubmit}>
          <header className="flex items-start gap-3 border-b border-line-soft px-5 py-4">
            <div className="min-w-0 flex-1">
              <DialogTitle>{t("edit.title")}</DialogTitle>
              <DialogDescription className="mt-1 text-[12.5px] leading-[1.55] text-muted-foreground">
                {t("edit.description")}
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

          <div className="grid gap-4 px-5 py-4">
            {alertMessage ? (
              <div
                className="rounded-[8px] border border-danger-line bg-danger-soft px-3 py-2.5 text-[12.5px] leading-[1.55] text-danger outline-none focus-visible:ring-3 focus-visible:ring-danger/20"
                ref={alertRef}
                role="alert"
                tabIndex={-1}
              >
                {alertMessage}
              </div>
            ) : null}

            <div className="grid min-w-0 gap-1.5">
              <label className={fieldLabelClass} htmlFor="agent-edit-name">
                {t("edit.nameLabel")} <span aria-hidden="true">*</span>
              </label>
              <Input
                aria-describedby={
                  nameError ? "agent-edit-name-error" : undefined
                }
                aria-invalid={Boolean(nameError)}
                autoComplete="off"
                className={fieldInputClass}
                disabled={saving}
                id="agent-edit-name"
                maxLength={40}
                {...form.register("name")}
              />
              {nameError ? (
                <p className={fieldErrorClass} id="agent-edit-name-error">
                  {nameError}
                </p>
              ) : null}
            </div>

            <div className="grid min-w-0 gap-1.5">
              <label className={fieldLabelClass} htmlFor="agent-edit-email">
                {t("edit.emailLabel")} <span aria-hidden="true">*</span>
              </label>
              <Input
                aria-describedby={
                  emailError ? "agent-edit-email-error" : undefined
                }
                aria-invalid={Boolean(emailError)}
                autoComplete="off"
                className={fieldInputClass}
                disabled={saving}
                id="agent-edit-email"
                maxLength={254}
                type="email"
                {...form.register("email")}
              />
              {emailError ? (
                <p className={fieldErrorClass} id="agent-edit-email-error">
                  {emailError}
                </p>
              ) : null}
            </div>
          </div>

          <DialogFooter className="mt-0 flex flex-wrap items-center justify-end gap-2 border-t border-line-soft bg-secondary px-5 py-3.5">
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
              className="min-h-[36px] rounded-[7px]! border-primary! bg-primary! px-3.5 text-[12.5px]! font-semibold! text-white! transition-colors hover:border-primary-hover! hover:bg-primary-hover! active:not-aria-[haspopup]:translate-y-0 disabled:cursor-wait disabled:opacity-70"
              disabled={saving}
              type="submit"
              variant="ghost"
            >
              {saving ? (
                <>
                  <LoaderCircle
                    aria-hidden
                    className="size-[13px] animate-spin"
                    size={13}
                  />
                  {t("edit.submitting")}
                </>
              ) : (
                t("edit.submit")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
