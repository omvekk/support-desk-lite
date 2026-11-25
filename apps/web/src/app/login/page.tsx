import { LockKeyhole, ShieldCheck, Sparkles, TicketCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/language-switch";
import { getServerEnv } from "@/config/env.server";
import { LoginForm } from "@/features/auth/components/login-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return { title: t("title"), description: t("description") };
}

/**
 * Login surface.
 *
 * The former `login.css` values are reproduced with Tailwind utilities. Two
 * details are deliberate:
 *
 * - The brand panel grid texture is a decorative, `aria-hidden` absolutely
 *   positioned layer rather than a generated pseudo-element, so the texture is
 *   an explicit DOM node with its own mask; it sits at `-z-10` beneath the
 *   panel content inside the panel's `isolate` stacking context.
 * - Every media query below is written as an explicit `@media (max-width: …)`
 *   arbitrary variant. Tailwind's own `max-*` variants are exclusive in v4,
 *   while the frozen CSS used inclusive `max-width` queries; the 1080px and
 *   620px probes in the evidence set pin both boundaries.
 */
export default async function LoginPage() {
  const t = await getTranslations("login");
  const publicReadOnlyDemo = getServerEnv().BUSINESS_READ_ONLY;
  const presentation = publicReadOnlyDemo
    ? {
        heroFooter: t("heroFooter"),
        eyebrow: t("eyebrow"),
        heading: t("heading"),
        intro: t("intro"),
        noticeTitle: t("noticeTitle"),
        notice: t("notice"),
      }
    : {
        heroFooter: t("fullBusiness.heroFooter"),
        eyebrow: t("fullBusiness.eyebrow"),
        heading: t("fullBusiness.heading"),
        intro: t("fullBusiness.intro"),
        noticeTitle: t("fullBusiness.noticeTitle"),
        notice: t("fullBusiness.notice"),
      };

  return (
    <div className="grid min-h-svh grid-cols-[minmax(0,1.02fr)_minmax(420px,0.98fr)] [@media(max-width:1080px)]:grid-cols-1">
      <aside
        aria-label={t("brandName")}
        className="relative isolate flex flex-col overflow-x-hidden overflow-y-auto bg-brand-panel px-11 pt-[34px] pb-9 text-brand-panel-ink antialiased [@media(max-width:1080px)]:hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgb(255_255_255/3.5%)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/3.5%)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:linear-gradient(to_bottom,transparent_12%,black_70%)]"
        />
        <Link
          aria-label={t("brandName")}
          className="inline-flex w-fit items-center gap-[9px] text-inherit no-underline"
          href="/login"
        >
          <span
            aria-hidden="true"
            className="grid size-7 place-items-center rounded-[8px] bg-primary text-[13px] font-bold text-white"
          >
            S
          </span>
          <span className="grid text-[13px] font-semibold leading-[1.3] text-brand-panel-ink">
            {t("brandName")}
            <small className="text-[9px] font-medium uppercase tracking-[0.08em] text-brand-panel-subtle">
              {t("brandTagline")}
            </small>
          </span>
        </Link>

        <div className="login-hero mt-auto w-full max-w-[460px] pt-12 pb-10">
          <h1 className="text-[clamp(30px,3.3vw,43px)] font-semibold leading-[1.2] tracking-[-0.03em] text-brand-panel-title [overflow-wrap:anywhere]">
            <span>{t("heroTitleLead")}</span>
            <br />
            <span>
              {t("heroTitleBridge")}
              <em className="not-italic text-brand-panel-accent">
                {t("heroTitleAccent")}
              </em>
              {t("heroTitleTail")}
            </span>
          </h1>
          <p className="mt-3.5 max-w-[400px] text-[14.5px] leading-[1.75] text-brand-panel-muted [overflow-wrap:anywhere]">
            {t("heroDescription")}
          </p>

          <div className="mt-8 grid gap-3.5">
            <div className="flex min-w-0 items-start gap-[11px]">
              <span
                aria-hidden="true"
                className="grid size-[30px] flex-none place-items-center rounded-[8px] border border-brand-panel-tile-line bg-brand-panel-tile text-brand-panel-icon"
              >
                <TicketCheck size={17} strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-[13.5px] font-semibold leading-[1.4] text-brand-panel-heading [overflow-wrap:anywhere]">
                  {t("featureLifecycleTitle")}
                </h2>
                <p className="mt-0.5 text-[12.5px] leading-[1.6] text-brand-panel-copy [overflow-wrap:anywhere]">
                  {t("featureLifecycleDescription")}
                </p>
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-[11px]">
              <span
                aria-hidden="true"
                className="grid size-[30px] flex-none place-items-center rounded-[8px] border border-brand-panel-tile-line bg-brand-panel-tile text-brand-panel-icon"
              >
                <LockKeyhole size={17} strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-[13.5px] font-semibold leading-[1.4] text-brand-panel-heading [overflow-wrap:anywhere]">
                  {t("featureVisibilityTitle")}
                </h2>
                <p className="mt-0.5 text-[12.5px] leading-[1.6] text-brand-panel-copy [overflow-wrap:anywhere]">
                  {t("featureVisibilityDescription")}
                </p>
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-[11px]">
              <span
                aria-hidden="true"
                className="grid size-[30px] flex-none place-items-center rounded-[8px] border border-brand-panel-tile-line bg-brand-panel-tile text-brand-panel-icon"
              >
                <Sparkles size={17} strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-[13.5px] font-semibold leading-[1.4] text-brand-panel-heading [overflow-wrap:anywhere]">
                  {t("featureAiTitle")}
                </h2>
                <p className="mt-0.5 text-[12.5px] leading-[1.6] text-brand-panel-copy [overflow-wrap:anywhere]">
                  {t("featureAiDescription")}
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="flex flex-wrap items-center gap-2 text-[11.5px] leading-[1.5] text-brand-panel-footer">
          <span
            aria-hidden="true"
            className="size-[5px] flex-none rounded-full bg-brand-panel-dot"
          />
          {presentation.heroFooter}
        </p>
      </aside>

      <main className="relative flex items-center justify-center bg-card p-[34px_28px] [@media(max-width:1080px)]:min-h-svh [@media(max-width:1080px)]:items-start [@media(max-width:1080px)]:pt-[66px] [@media(max-width:620px)]:px-[18px] [@media(max-width:620px)]:pt-[62px] [@media(max-width:620px)]:pb-[26px]">
        <div className="absolute top-[18px] right-6 z-[6] [@media(max-width:620px)]:right-[18px]">
          <LanguageSwitch />
        </div>
        <div className="w-full max-w-[392px]">
          <header className="mb-5">
            <p className="mb-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-accent-foreground">
              <ShieldCheck
                aria-hidden="true"
                className="flex-none"
                size={14}
                strokeWidth={1.8}
              />
              {presentation.eyebrow}
            </p>
            <h2 className="text-[23px] font-semibold leading-[1.3] tracking-[-0.02em] text-foreground [overflow-wrap:anywhere]">
              {presentation.heading}
            </h2>
            <p className="mt-[5px] text-[13.5px] leading-[1.6] text-muted-foreground [overflow-wrap:anywhere]">
              {presentation.intro}
            </p>
          </header>

          <LoginForm showDemoAccounts={publicReadOnlyDemo} />

          <aside
            className={`flex items-start gap-2 rounded-[8px] border p-[10px_11px] text-[12px] leading-[1.55] ${
              publicReadOnlyDemo
                ? "mt-[18px] border-warning-line bg-warning-soft text-amber-strong"
                : "mt-5 border-border bg-muted text-muted-foreground"
            }`}
            role="note"
          >
            <LockKeyhole
              aria-hidden="true"
              className={`mt-px flex-none ${
                publicReadOnlyDemo ? "" : "text-primary"
              }`}
              size={15}
              strokeWidth={1.8}
            />
            <p>
              <strong className="font-semibold">
                {presentation.noticeTitle}:{" "}
              </strong>
              {presentation.notice}
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
