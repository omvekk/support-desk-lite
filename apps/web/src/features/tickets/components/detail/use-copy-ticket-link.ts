"use client";

import { useCallback, useState } from "react";

type CopyLinkStatus = "copied" | "failed" | null;

/**
 * Copies the current page URL with the existing clipboard/execCommand
 * fallback. The result label intentionally persists until the next copy.
 */
export function useCopyTicketLink() {
  const [copyLinkStatus, setCopyLinkStatus] = useState<CopyLinkStatus>(null);

  const copyLink = useCallback(async () => {
    let copied = false;
    try {
      const url = window.location.href;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      } else {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        try {
          input.select();
          copied = document.execCommand("copy");
        } finally {
          input.remove();
        }
      }
    } catch {
      copied = false;
    }
    setCopyLinkStatus(copied ? "copied" : "failed");
  }, []);

  return { copyLinkStatus, copyLink };
}
