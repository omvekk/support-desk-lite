"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { languageCookieName } from "@/i18n/constants";
import type { Locale } from "@/i18n/locale";
import "./language-switch.css";

export function LanguageSwitch() {
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("login");

  async function switchLocale(nextLocale: Locale) {
    if (locale === nextLocale) return;

    if (window.isSecureContext && "cookieStore" in window) {
      await window.cookieStore.set({
        expires: Date.now() + 31_536_000_000,
        name: languageCookieName,
        path: "/",
        sameSite: "lax",
        value: nextLocale,
      });
    } else {
      // biome-ignore lint/suspicious/noDocumentCookie: The Cookie Store API is unavailable outside secure contexts; only fixed locale values are serialized.
      document.cookie = `${languageCookieName}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    }

    document.documentElement.lang = nextLocale;
    router.refresh();
  }

  return (
    <fieldset aria-label={t("languageGroupLabel")} className="language-switch">
      <Button
        aria-label={t("switchToChinese")}
        aria-pressed={locale === "zh-CN"}
        className="language-switch__button"
        onClick={() => switchLocale("zh-CN")}
        type="button"
        variant="ghost"
      >
        中
      </Button>
      <Button
        aria-label={t("switchToEnglish")}
        aria-pressed={locale === "en"}
        className="language-switch__button"
        onClick={() => switchLocale("en")}
        type="button"
        variant="ghost"
      >
        EN
      </Button>
    </fieldset>
  );
}
