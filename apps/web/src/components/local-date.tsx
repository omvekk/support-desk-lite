"use client";

import { useEffect, useState } from "react";

function formatDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

export function LocalDate({ date, locale }: { date: string; locale: string }) {
  const [formatted, setFormatted] = useState("—");
  useEffect(() => setFormatted(formatDate(date, locale)), [date, locale]);
  return <time dateTime={date}>{formatted}</time>;
}
