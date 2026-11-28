"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

export function SettingsPageHeader({
  title,
  intro,
  chips,
  action,
}: {
  title: string;
  intro: string;
  chips: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="mb-[18px] flex flex-wrap items-start justify-between gap-3.5">
      <div className="min-w-0">
        <h1 className="text-[clamp(22px,2.4vw,28px)] font-semibold leading-[1.25] tracking-[-0.018em] text-foreground">
          {title}
        </h1>
        <p className="mt-[5px] max-w-[70ch] text-[13.5px] leading-normal text-muted-foreground">
          {intro}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">{chips}</div>
      </div>
      {action}
    </header>
  );
}

export function SettingsChip({
  children,
  tone = "default",
  mono = false,
  iconSize = 12,
}: {
  children: ReactNode;
  tone?: "default" | "muted" | "accent";
  mono?: boolean;
  iconSize?: 11 | 12;
}) {
  const toneClass =
    tone === "accent"
      ? "border-accent-line bg-accent-soft text-accent-foreground"
      : tone === "muted"
        ? "border-transparent bg-[var(--surface-3)] text-muted-foreground"
        : "border-border bg-card text-[var(--ink-2)]";
  const iconSizeClass =
    iconSize === 11 ? "[&>svg]:size-[11px]!" : "[&>svg]:size-3!";
  return (
    <Badge
      className={`h-6 gap-1.5 rounded-full px-2 py-0 text-[11.5px] font-medium ${iconSizeClass} ${toneClass} ${
        mono ? "font-mono text-[11px]" : ""
      }`}
    >
      {children}
    </Badge>
  );
}

export function SummaryGrid({ children }: { children: ReactNode }) {
  return (
    <section className="mb-4 grid overflow-hidden rounded-[14px] border border-border bg-card shadow-1 min-[640px]:grid-cols-3">
      {children}
    </section>
  );
}

export function SummaryCell({
  label,
  children,
  last = false,
}: {
  label: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className={`grid gap-1 px-4 py-3.5 ${
        last
          ? ""
          : "border-b border-[var(--line-soft)] min-[640px]:border-b-0 min-[640px]:border-r"
      }`}
    >
      <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        {label}
      </span>
      <strong className="break-words text-[14px] font-semibold text-foreground">
        {children}
      </strong>
    </div>
  );
}
