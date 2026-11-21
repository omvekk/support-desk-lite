"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lock,
  Shield,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export type SettingsFeedback = {
  tone: "success" | "error" | "info";
  title?: string;
  message: string;
} | null;

const toneClasses = {
  success: {
    box: "border-success-line bg-success-soft",
    icon: "text-success",
    title: "text-success",
  },
  error: {
    box: "border-danger-line bg-danger-soft",
    icon: "text-danger",
    title: "text-danger",
  },
  info: {
    box: "border-info-line bg-info-soft",
    icon: "text-info",
    title: "text-info",
  },
} as const;

export function SettingsAlert({
  feedback,
  onDismiss,
}: {
  feedback: SettingsFeedback;
  onDismiss: () => void;
}) {
  const t = useTranslations("aiAssistant");
  if (!feedback) return null;
  const tone = toneClasses[feedback.tone];
  const Icon =
    feedback.tone === "success"
      ? CheckCircle2
      : feedback.tone === "error"
        ? AlertTriangle
        : Info;

  return (
    <div
      className={`mb-3.5 flex items-start gap-2.5 rounded-[10px] border px-3.5 py-3 text-[13.5px] leading-[1.55] ${tone.box}`}
      role={feedback.tone === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden className={`mt-0.5 shrink-0 ${tone.icon}`} size={16} />
      <div className="min-w-0 flex-1">
        {feedback.title ? (
          <strong className={`block font-semibold ${tone.title}`}>
            {feedback.title}
          </strong>
        ) : null}
        <p className="m-0 mt-0.5 text-[var(--ink-2)]">{feedback.message}</p>
      </div>
      <Button
        aria-label={t("dismiss")}
        className="size-7 shrink-0 text-muted-foreground hover:bg-card"
        onClick={onDismiss}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <X aria-hidden size={15} />
      </Button>
    </div>
  );
}

export function ReadOnlyBanner() {
  const t = useTranslations("aiAssistant");
  return (
    <div
      className="mb-3.5 flex items-start gap-2.5 rounded-[10px] border border-warning-line bg-warning-soft px-3.5 py-3 text-[13.5px] leading-[1.55] text-warning"
      role="status"
    >
      <Lock aria-hidden className="mt-0.5 shrink-0" size={16} />
      <div>
        <strong className="block font-semibold">{t("readOnlyTitle")}</strong>
        <p className="m-0">{t("readOnlyBody")}</p>
      </div>
    </div>
  );
}

export function NoAccessPanel({ children }: { children?: ReactNode }) {
  const t = useTranslations("aiAssistant");
  return (
    <div className="grid justify-items-start gap-2.5 rounded-[14px] border border-border bg-card px-5 py-6 shadow-1">
      <span className="grid size-10 place-items-center rounded-[10px] bg-[var(--surface-3)] text-[var(--ink-2)]">
        <Shield aria-hidden size={20} />
      </span>
      <div>
        <h2 className="m-0 text-[15px] font-semibold">{t("noAccessTitle")}</h2>
        <p className="mt-1 mb-0 max-w-[56ch] text-[13.5px] leading-[1.55] text-muted-foreground">
          {t("noAccessBody")}
        </p>
      </div>
      {children}
    </div>
  );
}
