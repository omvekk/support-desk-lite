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
import type { AgentAccountCreateFormValues } from "@/features/agents/agent-account-create-form";
import {
  agentAccountCreateFieldErrors,
  agentAccountCreateFormSchema,
} from "@/features/agents/agent-account-create-form";
import { createAgentAccount } from "@/features/agents/requests";
import { ApiHttpError, ApiNetworkError } from "@/lib/api/http-client";

const fieldLabelClass =
  "text-[12.5px] font-semibold leading-[1.4] text-secondary-foreground";

const fieldInputClass =
  "h-10 rounded-[8px] border-input px-[11px] text-[13.5px]! hover:border-[var(--login-input-hover)] focus-visible:border-primary focus-visible:outline-none! focus-visible:ring-3 focus-visible:ring-ring/[0.12] aria-invalid:border-danger";

const fieldErrorClass = "m-0 text-[11.5px] leading-[1.45] text-danger";

const emptyValues: AgentAccountCreateFormValues = {
  name: "",
  email: "",
  password: "",
};

function fieldErrorMessage(
  message: string | undefined,
  t: ReturnType<typeof useTranslations>,
) {
  if (!message) return undefined;
  switch (message) {
    case agentAccountCreateFieldErrors.nameRequired:
      return t("validation.nameRequired");
    case agentAccountCreateFieldErrors.nameTooLong:
      return t("validation.nameTooLong");
    case agentAccountCreateFieldErrors.emailInvalid:
      return t("validation.emailInvalid");
    case agentAccountCreateFieldErrors.passwordTooShort:
      return t("validation.passwordTooShort");
    case agentAccountCreateFieldErrors.passwordTooLong:
      return t("validation.passwordTooLong");
    case "emailInUse":
      return t("errors.emailInUse");
    default:
      return message;
  }
}

export function CreateAgentDialog({
  businessWritesAllowed,
  open,
  onOpenChange,
  onCreated,
}: {
  businessWritesAllowed: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (agent: AgentAccount) => void | Promise<void>;
}) {
  const t = useTranslations("agentManagement");
  const [alert, setAlert] = useState<string>();
  const [showPassword, setShowPassword] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);
  const form = useForm<AgentAccountCreateFormValues>({
    resolver: zodResolver(agentAccountCreateFormSchema),
    mode: "onSubmit",
    defaultValues: emptyValues,
  });
  const mutation = useMutation({
    mutationFn: (values: AgentAccountCreateFormValues) =>
      createAgentAccount(clientEnv.NEXT_PUBLIC_API_URL, values),
  });
  const saving = mutation.isPending;

  useEffect(() => {
    if (!open) return;
    form.reset(emptyValues);
    setAlert(undefined);
    setShowPassword(false);
  }, [form, open]);

  useEffect(() => {
    if (alert) alertRef.current?.focus();
  }, [alert]);

  const nameError = fieldErrorMessage(form.formState.errors.name?.message, t);
  const emailError = fieldErrorMessage(form.formState.errors.email?.message, t);
  const passwordError = fieldErrorMessage(
    form.formState.errors.password?.message,
    t,
  );

  function dismiss() {
    if (saving) return;
    form.reset(emptyValues);
    setAlert(undefined);
    setShowPassword(false);
    onOpenChange(false);
  }

  async function submit(values: AgentAccountCreateFormValues) {
    setAlert(undefined);
    form.clearErrors();
    try {
      const created = await mutation.mutateAsync(values);
      form.reset(emptyValues);
      setShowPassword(false);
      await onCreated(created);
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiHttpError && error.status === 409) {
        form.setError("email", { type: "server", message: "emailInUse" });
        setAlert(t("errors.emailInUse"));
      } else if (error instanceof ApiHttpError && error.status === 401) {
        setAlert(t("errors.sessionExpired"));
      } else if (error instanceof ApiHttpError && error.status === 403) {
        setAlert(t("errors.forbidden"));
      } else if (error instanceof ApiNetworkError) {
        setAlert(t("errors.network"));
      } else {
        setAlert(t("errors.generic"));
      }
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!businessWritesAllowed) {
      setAlert(t("demoActionUnavailable"));
      return;
    }
    void form.handleSubmit(submit)(event);
  }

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
        initialFocus={() => document.getElementById("agent-create-name")}
      >
        <form className="grid gap-0" noValidate onSubmit={handleFormSubmit}>
          <header className="flex items-start gap-3 border-b border-line-soft px-5 py-4">
            <div className="min-w-0 flex-1">
              <DialogTitle>{t("create.title")}</DialogTitle>
              <DialogDescription className="mt-1 text-[12.5px] leading-[1.55] text-muted-foreground">
                {t("create.description")}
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
            {alert ? (
              <div
                className="rounded-[8px] border border-danger-line bg-danger-soft px-3 py-2.5 text-[12.5px] leading-[1.55] text-danger outline-none focus-visible:ring-3 focus-visible:ring-danger/20"
                ref={alertRef}
                role="alert"
                tabIndex={-1}
              >
                {alert}
              </div>
            ) : null}

            <div className="grid min-w-0 gap-1.5">
              <label className={fieldLabelClass} htmlFor="agent-create-name">
                {t("create.nameLabel")} <span aria-hidden="true">*</span>
              </label>
              <Input
                aria-describedby={
                  nameError ? "agent-create-name-error" : undefined
                }
                aria-invalid={Boolean(nameError)}
                autoComplete="off"
                className={fieldInputClass}
                disabled={saving}
                id="agent-create-name"
                maxLength={40}
                {...form.register("name")}
              />
              {nameError ? (
                <p className={fieldErrorClass} id="agent-create-name-error">
                  {nameError}
                </p>
              ) : null}
            </div>

            <div className="grid min-w-0 gap-1.5">
              <label className={fieldLabelClass} htmlFor="agent-create-email">
                {t("create.emailLabel")} <span aria-hidden="true">*</span>
              </label>
              <Input
                aria-describedby={
                  emailError ? "agent-create-email-error" : undefined
                }
                aria-invalid={Boolean(emailError)}
                autoComplete="off"
                className={fieldInputClass}
                disabled={saving}
                id="agent-create-email"
                maxLength={254}
                {...form.register("email")}
                type="email"
              />
              {emailError ? (
                <p className={fieldErrorClass} id="agent-create-email-error">
                  {emailError}
                </p>
              ) : null}
            </div>

            <div className="grid min-w-0 gap-1.5">
              <label
                className={fieldLabelClass}
                htmlFor="agent-create-password"
              >
                {t("create.passwordLabel")} <span aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <Input
                  aria-describedby="agent-create-password-help agent-create-password-error"
                  aria-invalid={Boolean(passwordError)}
                  autoComplete="new-password"
                  className={`${fieldInputClass} pr-11`}
                  disabled={saving}
                  id="agent-create-password"
                  maxLength={128}
                  type={showPassword ? "text" : "password"}
                  {...form.register("password")}
                />
                <Button
                  aria-label={
                    showPassword ? t("hidePassword") : t("showPassword")
                  }
                  className="absolute top-1/2 right-1 size-8 -translate-y-1/2 text-muted-foreground"
                  disabled={saving}
                  onClick={() => setShowPassword((visible) => !visible)}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden size={16} />
                  ) : (
                    <Eye aria-hidden size={16} />
                  )}
                </Button>
              </div>
              <p
                className="m-0 text-[11.5px] leading-[1.45] text-muted-foreground"
                id="agent-create-password-help"
              >
                {t("create.passwordHint")}
              </p>
              {passwordError ? (
                <p className={fieldErrorClass} id="agent-create-password-error">
                  {passwordError}
                </p>
              ) : null}
            </div>
          </div>

          <DialogFooter className="mt-0 flex-wrap items-center justify-end border-t border-line-soft bg-surface-actions px-5 py-3.5">
            <Button
              className="text-[13px]! font-semibold!"
              disabled={saving}
              onClick={dismiss}
              size="sm"
              type="button"
              variant="outline"
            >
              {t("cancel")}
            </Button>
            <Button
              aria-busy={saving}
              className="border border-foreground bg-foreground text-[13px]! font-semibold! text-primary-foreground hover:bg-foreground/85"
              disabled={saving}
              size="sm"
              type="submit"
            >
              {saving ? (
                <LoaderCircle aria-hidden className="animate-spin" size={14} />
              ) : null}
              {saving ? t("create.submitting") : t("create.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
