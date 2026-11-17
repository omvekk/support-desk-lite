"use client";

import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { knowledgePageMainClass } from "@/features/knowledge/knowledge-page-classes";

export function KnowledgeArticleRouteLoading() {
  const t = useTranslations("knowledgeArticle");

  return (
    <main
      aria-live="polite"
      className={`${knowledgePageMainClass} flex min-h-[200px] items-center gap-2.5 text-muted-foreground`}
      role="status"
    >
      <LoaderCircle aria-hidden className="animate-spin" size={28} />
      {t("loading")}
    </main>
  );
}
