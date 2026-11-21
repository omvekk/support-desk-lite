"use client";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { aiAssistantPageMainClass } from "@/features/ai-assistant/page-classes";

export function SettingsPageLoadError({
  body,
  retryLabel,
  onRetry,
}: {
  body: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <main className={aiAssistantPageMainClass}>
      <div className="grid justify-items-start gap-3 rounded-[14px] border border-border bg-card px-5 py-7">
        <p className="m-0 text-[13.5px] text-muted-foreground" role="alert">
          {body}
        </p>
        <Button
          className="text-[13px]! font-semibold!"
          onClick={onRetry}
          size="sm"
          type="button"
          variant="outline"
        >
          <RefreshCw aria-hidden size={13} />
          {retryLabel}
        </Button>
      </div>
    </main>
  );
}
