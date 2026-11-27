"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { AgentAccount } from "@repo/contracts";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle, X } from "lucide-react";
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
import type { AgentAccountPasswordResetFormValues } from "@/features/agents/agent-account-edit-form";
import {
  agentAccountPasswordResetFieldErrors,
  agentAccountPasswordResetFormSchema,
} from "@/features/agents/agent-account-edit-form";
import { agentAccountActionErrorMessageKey } from "@/features/agents/agent-account-error-message";
import { resetAgentAccountPassword } from "@/features/agents/requests";

const fieldLabelClass =
  "text-[12.5px] font-semibold leading-[1.4] text-secondary-foreground";
const fieldInputClass =
  "h-10 rounded-[8px] border-input px-[11px] text-[13.5px]! hover:border-[var(--login-input-hover)] focus-visible:border-primary focus-visible:outline-none! focus-visible:ring-3 focus-visible:ring-ring/[0.12] aria-invalid:border-danger";
const fieldErrorClass = "m-0 text-[11.5px] leading-[1.45] text-danger";
const emptyValues: AgentAccountPasswordResetFormValues = {
  password: "",
  confirmation: "",
};

function fieldErrorMessage(
  message: string | undefined,
  t: ReturnType<typeof useTranslations>,
) {
  switch (message) {
    case agentAccountPasswordResetFieldErrors.passwordTooShort:
      return t("validation.passwordTooShort");
    case agentAccountPasswordResetFieldErrors.passwordTooLong:
      return t("validation.passwordTooLong");
    case agentAccountPasswordResetFieldErrors.passwordMismatch:
      return t("validation.passwordMismatch");
    default:
      return undefined;
  }
}

export function ResetAgentPasswordDialog({
  agent,
  businessWritesAllowed,
  onOpenChange,
  onReset,
  open,
}: {
  agent: AgentAccount | null;
  businessWritesAllowed: boolean;
  onOpenChange: (open: boolean) => void;
  onReset: (agent: AgentAccount) => void | Promise<void>;
  open: boolean;
}) {
  const t = useTranslations("agentManagement");
  const [showPassword, setShowPassword] = useState(false);
  const [demoBlocked, setDemoBlocked] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);
  const form = useForm<AgentAccountPasswordResetFormValues>({
    resolver: zodResolver(agentAccountPasswordResetFormSchema),
    mode: "onSubmit",
    defaultValues: emptyValues,
  });
  const mutation = useMutation({
    mutationFn: (password: string) => {
      if (!agent) throw new Error("No Agent is selected for a password reset");
      return resetAgentAccountPassword(
        clientEnv.NEXT_PUBLIC_API_URL,
        agent.id,
        {
          password,
        },
      );
    },
  });
  const resetMutation = mutation.reset;
  const saving = mutation.isPending;
  const alert = mutation.error;

  useEffect(() => {
    if (!open || !agent) return;
    form.reset(emptyValues);
    resetMutation();
    setDemoBlocked(false);
    setShowPassword(false);
  }, [agent, form, open, resetMutation]);

  useEffect(() => {
    if (alert || demoBlocked) alertRef.current?.focus();
  }, [alert, demoBlocked]);

  function dismiss() {
    if (saving) return;
    form.reset(emptyValues);
    resetMutation();
    setDemoBlocked(false);
    setShowPassword(false);
    onOpenChange(false);
  }

  async function submit(values: AgentAccountPasswordResetFormValues) {
    setDemoBlocked(false);
    form.clearErrors();
    try {
      const updated = await mutation.mutateAsync(values.password);
      await onReset(updated);
      form.reset(emptyValues);
      setShowPassword(false);
      onOpenChange(false);
    } catch {
      // The mutation retains the API error so the dialog can show a retry message.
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

  const passwordError = fieldErrorMessage(
    form.formState.errors.password?.message,
    t,
  );
  const confirmationError = fieldErrorMessage(
    form.formState.errors.confirmation?.message,
    t,
  );
  const alertMessage = demoBlocked
    ? t("demoActionUnavailable")
    : alert
      ? t(
          agentAccountActionErrorMessageKey(alert, {
            fallback: "errors.passwordResetGeneric",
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
        className="top-1/2! left-[50vw]! w-[min(460px,calc(100vw-2rem))]! -translate-x-1/2! -translate-y-1/2! rounded-[14px]! p-0! max-h-[min(90dvh,820px)]!"
        initialFocus={() => document.getElementById("agent-reset-password")}
      >
        <form className="grid gap-0" noValidate onSubmit={handleFormSubmit}>
          <header className="flex items-start gap-3 border-b border-line-soft px-5 py-4">
            <div className="min-w-0 flex-1">
              <DialogTitle>{t("passwordReset.title")}</DialogTitle>
              <DialogDescription className="mt-1 text-[12.5px] leading-[1.55] text-muted-foreground">
                {t("passwordReset.description", { name: agent?.name ?? "" })}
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
              <label className={fieldLabelClass} htmlFor="agent-reset-password">
                {t("passwordReset.passwordLabel")}{" "}
                <span aria-hidden="true">*</span>
              </label>
              <div className="relative min-w-0">
                <Input
                  aria-describedby={
                    passwordError ? "agent-reset-password-error" : undefined
                  }
                  aria-invalid={Boolean(passwordError)}
                  autoComplete="new-password"
                  className={`${fieldInputClass} pr-11`}
                  disabled={saving}
                  id="agent-reset-password"
                  maxLength={128}
                  type={showPassword ? "text" : "password"}
                  {...form.register("password")}
                />
                <Button
                  aria-label={t(showPassword ? "hidePassword" : "showPassword")}
                  className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
                  disabled={saving}
                  onClick={() => setShowPassword((visible) => !visible)}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden size={15} />
                  ) : (
                    <Eye aria-hidden size={15} />
                  )}
                </Button>
              </div>
              {passwordError ? (
                <p className={fieldErrorClass} id="agent-reset-password-error">
                  {passwordError}
                </p>
              ) : (
                <p className="m-0 text-[11.5px] leading-[1.45] text-muted-foreground">
                  {t("passwordReset.passwordHint")}
                </p>
              )}
            </div>

            <div className="grid min-w-0 gap-1.5">
              <label
                className={fieldLabelClass}
                htmlFor="agent-reset-confirmation"
              >
                {t("passwordReset.confirmLabel")}{" "}
                <span aria-hidden="true">*</span>
              </label>
              <Input
                aria-describedby={
                  confirmationError
                    ? "agent-reset-confirmation-error"
                    : undefined
                }
                aria-invalid={Boolean(confirmationError)}
                autoComplete="new-password"
                className={fieldInputClass}
                disabled={saving}
                id="agent-reset-confirmation"
                maxLength={128}
                type={showPassword ? "text" : "password"}
                {...form.register("confirmation")}
              />
              {confirmationError ? (
                <p
                  className={fieldErrorClass}
                  id="agent-reset-confirmation-error"
                >
                  {confirmationError}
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
                  {t("passwordReset.submitting")}
                </>
              ) : (
                t("passwordReset.submit")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
