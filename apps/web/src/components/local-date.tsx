"use client";

import { useEffect, useState } from "react";

function formatDate(
  date: string,
  locale: string,
  format: "shortDate" | "shortDateTime" | "time" | "relative",
): string {
  const value = new Date(date);
  if (format === "relative") {
    const elapsedMs = Math.max(0, Date.now() - value.getTime());
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    if (elapsedMs < 60_000) {
      return relative.format(0, "second");
    }
    if (elapsedMs < 60 * 60_000) {
      return relative.format(-Math.round(elapsedMs / 60_000), "minute");
    }
    if (elapsedMs < 24 * 60 * 60_000) {
      return relative.format(-Math.round(elapsedMs / (60 * 60_000)), "hour");
    }
    if (elapsedMs < 48 * 60 * 60_000) {
      return relative.format(-1, "day");
    }
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
    }).format(value);
  }

  return new Intl.DateTimeFormat(locale, {
    ...(format === "shortDate" || format === "shortDateTime"
      ? { day: "numeric" as const, month: "short" as const }
      : {}),
    ...(format === "shortDate"
      ? {}
      : { hour: "2-digit" as const, minute: "2-digit" as const }),
  }).format(value);
}

export function LocalDate({
  date,
  locale,
  format = "shortDateTime",
}: {
  date: string;
  locale: string;
  format?: "shortDate" | "shortDateTime" | "time" | "relative";
}) {
  const [formatted, setFormatted] = useState("—");
  useEffect(
    () => setFormatted(formatDate(date, locale, format)),
    [date, format, locale],
  );
  return (
    <time dateTime={date} title={new Date(date).toISOString()}>
      {formatted}
    </time>
  );
}
