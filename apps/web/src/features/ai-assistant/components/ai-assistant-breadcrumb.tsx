"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

const breadcrumbClass =
  "desk-breadcrumb flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground";

const crumbTextClass =
  "min-w-0 max-w-[48ch] overflow-hidden text-ellipsis whitespace-nowrap font-sans text-[13px] font-medium text-[var(--ink-2)]";

const separatorClass = "desk-breadcrumb__separator text-breadcrumb-separator";

export function AiAssistantBreadcrumb() {
  const t = useTranslations("workspace");
  const pathname = usePathname();
  const isVector = pathname.startsWith("/desk/ai/vector");
  const currentLabel = isVector ? t("vectorProcessing") : t("aiAnalysis");

  return (
    <nav aria-label={t("breadcrumb")} className={breadcrumbClass}>
      <span className={crumbTextClass}>{t("aiAssistant")}</span>
      <span aria-hidden="true" className={separatorClass}>
        /
      </span>
      <span aria-current="page" className={crumbTextClass}>
        {currentLabel}
      </span>
    </nav>
  );
}
