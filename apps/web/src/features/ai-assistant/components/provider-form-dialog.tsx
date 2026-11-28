"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  type ProviderConfiguration,
  type ProviderConfigurationCreateRequest,
  type ProviderConfigurationUpdateRequest,
  type ProviderType,
  providerDisplayNameMaxLength,
} from "@repo/contracts";
import { Eye, EyeOff, Info, LoaderCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { clientEnv } from "@/config/env.client";
import type {
  ProviderFormAlert,
  ProviderFormField,
} from "@/features/ai-assistant/errors";
import {
  createProviderErrorCopy,
  mapProviderApiError,
} from "@/features/ai-assistant/errors";
import {
  aiAssistantDialogClass,
  aiAssistantFieldInputClass,
  aiAssistantMonoFieldInputClass,
} from "@/features/ai-assistant/page-classes";
import {
  createProviderConfiguration,
  updateProviderConfiguration,
} from "@/features/ai-assistant/requests";
import type { ProviderFormValues } from "@/features/ai-assistant/schemas";
import {
  normalizeProviderBaseUrl,
  providerFormErrorKeys,
  providerFormSchema,
} from "@/features/ai-assistant/schemas";
import { ApiHttpError } from "@/lib/api/http-client";

type DialogMode = "add" | "edit";

const fieldLabelClass =
  "text-[13px] font-semibold leading-[1.4] text-[var(--ink-2)]";

function fieldErrorText(
  field: ProviderFormField,
  key: string | undefined,
  t: ReturnType<typeof useTranslations>,
): string | undefined {
  if (!key) return undefined;
  if (key === providerFormErrorKeys.displayNameRequired) {
    return t("validation.displayName");
  }
  if (key === providerFormErrorKeys.baseUrlRequired) {
    return t("validation.baseUrlRequired");
  }
  if (key === providerFormErrorKeys.baseUrlHttps) {
    return t("validation.baseUrlHttps");
  }
  if (key === providerFormErrorKeys.baseUrlPublic) {
    return t("validation.baseUrlPublic");
  }
  if (key === providerFormErrorKeys.modelIdRequired) {
    return t("validation.modelId");
  }
  if (key === providerFormErrorKeys.apiKeyRequired) {
    return t("validation.apiKey");
  }
  if (key === providerFormErrorKeys.apiKeyRequiredForBaseUrlChange) {
    return t("validation.apiKeyForBaseUrlChange");
  }
  return field === "baseUrl" ? t("validation.baseUrlHttps") : key;
}

export function ProviderFormDialog({
  open,
  demoMode,
  providerType,
  provider,
  onOpenChange,
  onSaved,
  onRefreshList,
}: {
  open: boolean;
  demoMode: boolean;
  providerType: ProviderType;
  provider: ProviderConfiguration | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (
    provider: ProviderConfiguration,
    mode: DialogMode,
  ) => void | Promise<void>;
  onRefreshList: () => Promise<void>;
}) {
  const t = useTranslations("aiAssistant");
  const tVector = useTranslations("aiVectorSettings");
  const isEdit = Boolean(provider);
  const isVector = providerType === "embedding";
  const [showKey, setShowKey] = useState(false);
  const [alert, setAlert] = useState<ProviderFormAlert | null>(null);
  const [saving, setSaving] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const form = useForm<ProviderFormValues>({
    resolver: zodResolver(providerFormSchema),
    mode: "onSubmit",
    defaultValues: {
      displayName: provider?.displayName ?? "",
      baseUrl: provider?.baseUrl ?? "",
      modelId: provider?.modelId ?? "",
      apiKey: "",
      keyMode: provider ? "keep" : "replace",
      requestDimensions: provider?.requestDimensions ?? false,
      originalBaseUrl: provider?.baseUrl ?? "",
    },
  });
  const keyMode = form.watch("keyMode");

  // biome-ignore lint/correctness/useExhaustiveDependencies: Reset only when the dialog opens or switches provider; a list refetch must not discard edits.
  useEffect(() => {
    if (!open) return;
    form.reset({
      displayName: provider?.displayName ?? "",
      baseUrl: provider?.baseUrl ?? "",
      modelId: provider?.modelId ?? "",
      apiKey: "",
      keyMode: provider ? "keep" : "replace",
      requestDimensions: provider?.requestDimensions ?? false,
      originalBaseUrl: provider?.baseUrl ?? "",
    });
    setAlert(null);
    setShowKey(false);
    setSaving(false);
  }, [form, open, provider?.id]);

  useEffect(() => {
    if (!alert) return;
    alertRef.current?.focus();
  }, [alert]);

  useEffect(() => {
    if (open && isEdit && keyMode === "keep") {
      form.setValue("apiKey", "");
    }
    if (keyMode === "replace") {
      form.clearErrors("apiKey");
    }
  }, [form, isEdit, keyMode, open]);

  const copy = createProviderErrorCopy(t);

  async function submit(values: ProviderFormValues) {
    setAlert(null);
    form.clearErrors();
    if (provider?.isDefault) {
      setAlert({
        title: t("errors.defaultLockedTitle"),
        body: t("errors.defaultLockedBody"),
      });
      await onRefreshList();
      return;
    }
    if (
      provider &&
      values.keyMode === "keep" &&
      normalizeProviderBaseUrl(values.baseUrl) !==
        normalizeProviderBaseUrl(provider.baseUrl)
    ) {
      form.setError("apiKey", {
        message: providerFormErrorKeys.apiKeyRequiredForBaseUrlChange,
      });
      setAlert({ body: t("validation.apiKeyForBaseUrlChange") });
      return;
    }

    const baseUrl = values.baseUrl.trim();
    setSaving(true);
    try {
      if (provider) {
        const body: ProviderConfigurationUpdateRequest = {
          displayName: values.displayName.trim(),
          baseUrl,
          modelId: values.modelId.trim(),
          ...(isVector ? { requestDimensions: values.requestDimensions } : {}),
          ...(values.keyMode === "replace"
            ? { apiKey: values.apiKey.trim() }
            : {}),
        };
        const saved = await updateProviderConfiguration(
          clientEnv.NEXT_PUBLIC_API_URL,
          provider.id,
          body,
        );
        form.setValue("apiKey", "");
        form.setValue("keyMode", "keep");
        setShowKey(false);
        // Keep the dialog and save button pending until the parent has
        // refreshed the list and closed the dialog.
        await onSaved(saved, "edit");
      } else {
        const body: ProviderConfigurationCreateRequest = {
          providerType,
          displayName: values.displayName.trim(),
          baseUrl,
          modelId: values.modelId.trim(),
          apiKey: values.apiKey.trim(),
          requestDimensions: isVector ? values.requestDimensions : false,
        };
        const saved = await createProviderConfiguration(
          clientEnv.NEXT_PUBLIC_API_URL,
          body,
        );
        form.setValue("apiKey", "");
        form.setValue("keyMode", "keep");
        setShowKey(false);
        await onSaved(saved, "add");
      }
    } catch (error) {
      const mapped = mapProviderApiError(error, copy);
      setAlert(mapped.alert);
      for (const [field, message] of Object.entries(mapped.fieldErrors ?? {})) {
        form.setError(field as ProviderFormField, { message });
      }
      if (mapped.refetchList) await onRefreshList();
      if (error instanceof ApiHttpError && error.status === 401) {
        setAlert({
          body: t("errors.sessionExpired"),
        });
      }
    } finally {
      setSaving(false);
    }
  }

  const displayNameError = fieldErrorText(
    "displayName",
    form.formState.errors.displayName?.message,
    t,
  );
  const baseUrlError = fieldErrorText(
    "baseUrl",
    form.formState.errors.baseUrl?.message,
    t,
  );
  const modelIdError = fieldErrorText(
    "modelId",
    form.formState.errors.modelId?.message,
    t,
  );
  const apiKeyError = fieldErrorText(
    "apiKey",
    form.formState.errors.apiKey?.message,
    t,
  );
  const showKeyInput = !isEdit || keyMode === "replace";

  return (
    <Dialog
      dismissOnEscape={!saving}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && saving) return;
        onOpenChange(nextOpen);
      }}
      open={open}
    >
      <DialogContent
        className={`${aiAssistantDialogClass} max-h-[calc(100dvh-48px)]!`}
        initialFocus={() => document.getElementById("ai-provider-name")}
      >
        <form
          className="grid gap-0"
          noValidate
          onSubmit={(event) => {
            if (demoMode) {
              event.preventDefault();
              setAlert({ body: t("demoActionUnavailable") });
              return;
            }
            void form.handleSubmit(submit)(event);
          }}
        >
          <input type="hidden" {...form.register("originalBaseUrl")} />
          <header className="flex items-start gap-3 border-b border-[var(--line-soft)] px-5 py-4">
            <div className="min-w-0 flex-1">
              <DialogTitle>
                {isEdit
                  ? isVector
                    ? t("editVectorTitle")
                    : t("editAnalysisTitle")
                  : isVector
                    ? t("addVectorTitle")
                    : t("addAnalysisTitle")}
              </DialogTitle>
              <DialogDescription className="mt-1 text-[13px] text-muted-foreground">
                {isEdit
                  ? isVector
                    ? t("editVectorDescription")
                    : t("editAnalysisDescription")
                  : isVector
                    ? t("addVectorDescription")
                    : t("addAnalysisDescription")}
              </DialogDescription>
            </div>
            <Button
              aria-label={t("close")}
              className="size-8 shrink-0 text-muted-foreground"
              disabled={saving}
              onClick={() => onOpenChange(false)}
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
                className="rounded-[8px] border border-danger-line bg-danger-soft px-3 py-2.5 text-[13px] leading-[1.55] text-danger outline-none focus-visible:ring-3 focus-visible:ring-danger/20"
                ref={alertRef}
                role="alert"
                tabIndex={-1}
              >
                {alert.title ? (
                  <strong className="block font-semibold">{alert.title}</strong>
                ) : null}
                <p className="m-0 mt-0.5">{alert.body}</p>
              </div>
            ) : null}

            <div className="grid gap-1.5">
              <label className={fieldLabelClass} htmlFor="ai-provider-name">
                {t("displayNameLabel")} <span aria-hidden>*</span>
              </label>
              <Input
                aria-describedby={
                  displayNameError ? "ai-provider-name-error" : undefined
                }
                aria-invalid={Boolean(displayNameError)}
                autoComplete="off"
                className={aiAssistantFieldInputClass}
                id="ai-provider-name"
                maxLength={providerDisplayNameMaxLength}
                placeholder={
                  isVector
                    ? t("displayNamePlaceholderVector")
                    : t("displayNamePlaceholderAnalysis")
                }
                {...form.register("displayName")}
              />
              {displayNameError ? (
                <p
                  className="m-0 text-[12.5px] leading-normal text-danger"
                  id="ai-provider-name-error"
                >
                  {displayNameError}
                </p>
              ) : null}
            </div>

            <div className="grid gap-1.5">
              <label className={fieldLabelClass} htmlFor="ai-provider-base-url">
                {t("baseUrlLabel")} <span aria-hidden>*</span>
              </label>
              <Input
                aria-describedby="ai-provider-base-url-helper ai-provider-base-url-error"
                aria-invalid={Boolean(baseUrlError)}
                autoComplete="off"
                className={aiAssistantMonoFieldInputClass}
                id="ai-provider-base-url"
                inputMode="url"
                placeholder={t("baseUrlPlaceholder")}
                type="url"
                {...form.register("baseUrl")}
              />
              <p
                className="m-0 text-[12.5px] leading-normal text-muted-foreground"
                id="ai-provider-base-url-helper"
              >
                {t("baseUrlHelper")}
              </p>
              {baseUrlError ? (
                <p
                  className="m-0 text-[12.5px] leading-normal text-danger"
                  id="ai-provider-base-url-error"
                >
                  {baseUrlError}
                </p>
              ) : null}
            </div>

            <div className="grid gap-1.5">
              <label className={fieldLabelClass} htmlFor="ai-provider-model">
                {t("modelIdLabel")} <span aria-hidden>*</span>
              </label>
              <Input
                aria-describedby={
                  modelIdError ? "ai-provider-model-error" : undefined
                }
                aria-invalid={Boolean(modelIdError)}
                autoComplete="off"
                className={aiAssistantMonoFieldInputClass}
                id="ai-provider-model"
                placeholder={
                  isVector
                    ? t("modelIdPlaceholderVector")
                    : t("modelIdPlaceholderAnalysis")
                }
                {...form.register("modelId")}
              />
              {modelIdError ? (
                <p
                  className="m-0 text-[12.5px] leading-normal text-danger"
                  id="ai-provider-model-error"
                >
                  {modelIdError}
                </p>
              ) : null}
            </div>

            {isVector ? (
              <Controller
                control={form.control}
                name="requestDimensions"
                render={({ field }) => (
                  <label
                    className="flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-border bg-card px-3 py-2.5 text-[13px] leading-[1.5] text-[var(--ink-2)] transition-colors hover:border-[var(--input-hover)]"
                    htmlFor="ai-provider-dimensions"
                  >
                    <Checkbox
                      checked={field.value}
                      id="ai-provider-dimensions"
                      inputRef={field.ref}
                      name={field.name}
                      onCheckedChange={field.onChange}
                    />
                    <span className="grid gap-0.5">
                      <strong className="text-[13px] font-semibold text-foreground">
                        {tVector("dimensionsLabel")}
                      </strong>
                      <span className="text-[12.5px] leading-normal text-muted-foreground">
                        {tVector("dimensionsHelperPrefix")}{" "}
                        <code className="font-mono text-[11.5px]">
                          dimensions: 1024
                        </code>
                        {tVector("dimensionsHelperSuffix")}
                      </span>
                    </span>
                  </label>
                )}
              />
            ) : null}

            {isEdit ? (
              <div className="grid gap-2">
                <span className={fieldLabelClass}>{t("keyStatusLabel")}</span>
                <Controller
                  control={form.control}
                  name="keyMode"
                  render={({ field }) => (
                    <RadioGroup
                      aria-label={t("keyStatusLabel")}
                      inputRef={field.ref}
                      name={field.name}
                      onValueChange={field.onChange}
                      value={field.value}
                    >
                      <label
                        className={`grid cursor-pointer grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5 rounded-[8px] border px-3 py-2.5 text-foreground transition-colors ${
                          keyMode === "keep"
                            ? "border-accent bg-accent-soft"
                            : "border-border bg-card"
                        }`}
                        htmlFor="ai-provider-key-keep"
                      >
                        <RadioGroupItem
                          id="ai-provider-key-keep"
                          value="keep"
                        />
                        <span className="grid gap-0.5">
                          <strong className="text-[13.5px] font-semibold">
                            {t("keepCurrentKey")}
                          </strong>
                          <span className="text-[12.5px] leading-normal text-muted-foreground">
                            {t("keepCurrentKeyHint")}
                          </span>
                        </span>
                      </label>
                      <label
                        className={`grid cursor-pointer grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5 rounded-[8px] border px-3 py-2.5 text-foreground transition-colors ${
                          keyMode === "replace"
                            ? "border-accent bg-accent-soft"
                            : "border-border bg-card"
                        }`}
                        htmlFor="ai-provider-key-replace"
                      >
                        <RadioGroupItem
                          id="ai-provider-key-replace"
                          value="replace"
                        />
                        <span className="grid gap-0.5">
                          <strong className="text-[13.5px] font-semibold">
                            {t("replaceKey")}
                          </strong>
                          <span className="text-[12.5px] leading-normal text-muted-foreground">
                            {t("replaceKeyHint")}
                          </span>
                        </span>
                      </label>
                    </RadioGroup>
                  )}
                />
              </div>
            ) : null}

            {!showKeyInput && apiKeyError ? (
              <p
                className="m-0 text-[12.5px] leading-normal text-danger"
                id="ai-provider-key-error"
                role="alert"
              >
                {apiKeyError}
              </p>
            ) : null}

            {showKeyInput ? (
              <div className="grid gap-1.5">
                <label className={fieldLabelClass} htmlFor="ai-provider-key">
                  {isEdit ? t("newKeyLabel") : t("keyLabel")}{" "}
                  <span aria-hidden>*</span>
                </label>
                <div className="relative">
                  <Input
                    aria-describedby="ai-provider-key-helper ai-provider-key-error"
                    aria-invalid={Boolean(apiKeyError)}
                    autoComplete="new-password"
                    className={`${aiAssistantMonoFieldInputClass} pr-10`}
                    id="ai-provider-key"
                    placeholder={
                      isEdit ? t("newKeyPlaceholder") : t("keyPlaceholder")
                    }
                    type={showKey ? "text" : "password"}
                    {...form.register("apiKey")}
                  />
                  <Button
                    aria-label={showKey ? t("hidePassword") : t("showPassword")}
                    className="absolute top-1/2 right-1 size-8 -translate-y-1/2 text-muted-foreground"
                    onClick={() => setShowKey((visible) => !visible)}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    {showKey ? (
                      <EyeOff aria-hidden size={16} />
                    ) : (
                      <Eye aria-hidden size={16} />
                    )}
                  </Button>
                </div>
                <p
                  className="m-0 text-[12.5px] leading-normal text-muted-foreground"
                  id="ai-provider-key-helper"
                >
                  {isEdit
                    ? isVector
                      ? t("vectorReplaceKeyHelper")
                      : t("analysisReplaceKeyHelper")
                    : isVector
                      ? t("vectorKeyHelper")
                      : t("analysisKeyHelper")}
                </p>
                {apiKeyError ? (
                  <p
                    className="m-0 text-[12.5px] leading-normal text-danger"
                    id="ai-provider-key-error"
                  >
                    {apiKeyError}
                  </p>
                ) : null}
              </div>
            ) : null}

            <p className="m-0 flex items-start gap-1.5 border-t border-[var(--line-soft)] pt-3 text-[12.5px] leading-normal text-muted-foreground">
              <Info aria-hidden className="mt-0.5 shrink-0" size={13} />
              <span>
                {isVector ? t("vectorSaveNote") : t("analysisSaveNote")}
              </span>
            </p>
          </div>

          <DialogFooter className="mt-0 flex-wrap items-center justify-end border-t border-[var(--line-soft)] bg-[var(--surface-2)] px-5 py-3.5">
            <Button
              className="text-[13px]! font-semibold!"
              disabled={saving}
              onClick={() => onOpenChange(false)}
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
              {saving ? t("saving") : t("saveProvider")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
