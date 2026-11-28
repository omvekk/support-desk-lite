"use client";

import type { ProviderConfiguration } from "@repo/contracts";
import {
  AlertTriangle,
  ArrowRight,
  LoaderCircle,
  RefreshCw,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { aiAssistantSwitchDialogClass } from "@/features/ai-assistant/page-classes";

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <ArrowRight
        aria-hidden
        className="mt-0.5 shrink-0 text-accent-foreground"
        size={14}
      />
      <span>{children}</span>
    </li>
  );
}

export function VectorSwitchDialog({
  open,
  target,
  currentDefault,
  eligibleArticleCount,
  summaryPending,
  summaryError,
  pending,
  errorMessage,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  target: ProviderConfiguration | null;
  currentDefault: ProviderConfiguration | null;
  eligibleArticleCount: number | null;
  summaryPending: boolean;
  summaryError: boolean;
  pending: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("aiAssistant");
  const tVector = useTranslations("aiVectorSettings");
  const [acknowledged, setAcknowledged] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  // A cached zero is not evidence that the live summary is zero. Only treat it
  // as the zero state when the summary refresh actually succeeded.
  const zero =
    !summaryPending &&
    !summaryError &&
    eligibleArticleCount !== null &&
    eligibleArticleCount === 0;

  useEffect(() => {
    if (!open) return;
    setAcknowledged(false);
  }, [open]);

  useEffect(() => {
    if (!errorMessage) return;
    errorRef.current?.focus();
  }, [errorMessage]);

  if (!target) return null;

  return (
    <Dialog
      dismissOnEscape={!pending}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && pending) return;
        onOpenChange(nextOpen);
      }}
      open={open}
    >
      <DialogContent
        className={`${aiAssistantSwitchDialogClass} max-h-[calc(100dvh-48px)]!`}
      >
        <header className="flex items-start gap-3 border-b border-[var(--line-soft)] px-5 py-4">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-[9px] bg-accent-soft text-accent-foreground">
            <RefreshCw aria-hidden size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle>{tVector("switchTitle")}</DialogTitle>
            <DialogDescription className="mt-1 text-[13px] text-muted-foreground">
              {zero ? tVector("switchDescZero") : tVector("switchDesc")}
            </DialogDescription>
          </div>
          <Button
            aria-label={t("close")}
            className="size-8 shrink-0 text-muted-foreground"
            disabled={pending}
            onClick={() => onOpenChange(false)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <X aria-hidden size={17} />
          </Button>
        </header>

        <div className="grid gap-3.5 px-5 py-4">
          {errorMessage ? (
            <div
              className="rounded-[8px] border border-danger-line bg-danger-soft px-3 py-2.5 text-[13px] leading-[1.55] text-danger outline-none focus-visible:ring-3 focus-visible:ring-danger/20"
              ref={errorRef}
              role="alert"
              tabIndex={-1}
            >
              {errorMessage}
            </div>
          ) : null}

          <div className="grid gap-2.5 rounded-[10px] border border-border bg-[var(--surface-2)] px-3.5 py-3">
            <div className="grid gap-0.5">
              <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                {tVector("switchCurrent")}
              </span>
              <strong className="break-words text-[14px] font-semibold text-foreground">
                {currentDefault?.displayName ?? tVector("indexNotSetBadge")}
              </strong>
            </div>
            <div aria-hidden className="h-px bg-border" />
            <div className="grid gap-0.5">
              <span className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                {tVector("switchTarget")}
              </span>
              <strong className="break-words text-[14px] font-semibold text-accent-foreground">
                {target.displayName}
              </strong>
            </div>
          </div>

          <div className="grid gap-2">
            <h3 className="m-0 text-[13.5px] font-semibold text-foreground">
              {tVector("switchWhatHappens")}
            </h3>
            <ul className="m-0 grid list-none gap-2 p-0 text-[13px] leading-[1.55] text-[var(--ink-2)]">
              <Bullet>{tVector("switchBulletBoth")}</Bullet>
              <Bullet>{tVector("switchBulletIndex")}</Bullet>
              <Bullet>{tVector("switchBulletCoverage")}</Bullet>
              {zero ? <Bullet>{tVector("switchBulletZero")}</Bullet> : null}
              <Bullet>{tVector("switchBulletReading")}</Bullet>
              <Bullet>{tVector("switchBulletRetry")}</Bullet>
            </ul>
          </div>

          <div className="flex items-start gap-2 rounded-[8px] border border-warning-line bg-warning-soft px-3 py-2.5 text-[12.5px] leading-[1.55] text-warning">
            <AlertTriangle aria-hidden className="mt-0.5 shrink-0" size={14} />
            <p className="m-0">
              {summaryPending
                ? tVector("indexLoadingSummary")
                : summaryError || eligibleArticleCount === null
                  ? tVector("indexUnavailable")
                  : zero
                    ? tVector("switchImpactZero")
                    : tVector("switchImpact", { n: eligibleArticleCount })}
            </p>
          </div>

          <label
            className="flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-border px-3 py-2.5 text-[13px] leading-[1.5] text-[var(--ink-2)] transition-colors hover:border-[var(--input-hover)]"
            htmlFor="ai-switch-ack"
          >
            <Checkbox
              checked={acknowledged}
              className="mt-0.5"
              disabled={pending}
              id="ai-switch-ack"
              onCheckedChange={setAcknowledged}
            />
            <span>
              {zero ? tVector("switchAckZero") : tVector("switchAck")}
            </span>
          </label>
        </div>

        <DialogFooter className="mt-0 flex-wrap items-center justify-end border-t border-[var(--line-soft)] bg-[var(--surface-2)] px-5 py-3.5">
          <Button
            className="text-[13px]! font-semibold!"
            disabled={pending}
            onClick={() => onOpenChange(false)}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("cancel")}
          </Button>
          <Button
            aria-busy={pending}
            className="border border-foreground bg-foreground text-[13px]! font-semibold! text-primary-foreground hover:bg-foreground/85"
            disabled={
              !acknowledged ||
              pending ||
              summaryPending ||
              summaryError ||
              eligibleArticleCount === null
            }
            onClick={onConfirm}
            size="sm"
            type="button"
          >
            {pending ? (
              <LoaderCircle aria-hidden className="animate-spin" size={14} />
            ) : null}
            {pending
              ? tVector("switchPending")
              : zero
                ? tVector("switchConfirmZero")
                : tVector("switchConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
