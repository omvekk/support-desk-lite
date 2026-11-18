"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { languageCookieName } from "@/i18n/constants";
import type { Locale } from "@/i18n/locale";

/**
 * Locale toggle.
 *
 * The former `language-switch.css` is reproduced inline: 28px shell, 22px
 * buttons, 11.5px/600 labels, pressed = ink fill, focus outline one pixel
 * outside the button (the global `button:focus-visible` outline uses a 2px
 * offset, so the offset override stays important). Font metrics are important
 * for the same unlayered `button { font: inherit }` reason as the login form.
 */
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
    <fieldset
      aria-label={t("languageGroupLabel")}
      className="language-switch m-0 inline-flex h-7 min-w-0 shrink-0 items-center rounded-[7px] border border-input bg-card p-0.5"
    >
      <Button
        aria-label={t("switchToChinese")}
        aria-pressed={locale === "zh-CN"}
        className="language-switch__button h-[22px] bg-clip-border min-w-[30px] rounded-[5px] border-0 bg-transparent px-[7px] text-[11.5px]! font-semibold! leading-none! tracking-[0.02em] text-muted-foreground transition-[background,color] duration-150 ease-[var(--ease)] hover:bg-muted hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-white aria-pressed:hover:bg-foreground aria-pressed:hover:text-white focus-visible:outline-offset-1! motion-reduce:transition-none"
        onClick={() => switchLocale("zh-CN")}
        type="button"
        variant="ghost"
      >
        中
      </Button>
      <Button
        aria-label={t("switchToEnglish")}
        aria-pressed={locale === "en"}
        className="language-switch__button h-[22px] bg-clip-border min-w-[30px] rounded-[5px] border-0 bg-transparent px-[7px] text-[11.5px]! font-semibold! leading-none! tracking-[0.02em] text-muted-foreground transition-[background,color] duration-150 ease-[var(--ease)] hover:bg-muted hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-white aria-pressed:hover:bg-foreground aria-pressed:hover:text-white focus-visible:outline-offset-1! motion-reduce:transition-none"
        onClick={() => switchLocale("en")}
        type="button"
        variant="ghost"
      >
        EN
      </Button>
    </fieldset>
  );
}
