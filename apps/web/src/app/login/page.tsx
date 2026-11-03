import { LockKeyhole, ShieldCheck, Sparkles, TicketCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/language-switch";
import { LoginForm } from "./login-form";
import "./login.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return { title: t("title"), description: t("description") };
}

export default async function LoginPage() {
  const t = await getTranslations("login");

  return (
    <div className="login-page">
      <aside aria-label={t("brandName")} className="login-brand-panel">
        <Link aria-label={t("brandName")} className="login-brand" href="/login">
          <span aria-hidden="true" className="login-brand__mark">
            S
          </span>
          <span className="login-brand__text">
            {t("brandName")}
            <small>{t("brandTagline")}</small>
          </span>
        </Link>

        <div className="login-hero">
          <h1 className="login-hero__title">
            <span>{t("heroTitleLead")}</span>
            <br />
            <span>
              {t("heroTitleBridge")}
              <em>{t("heroTitleAccent")}</em>
              {t("heroTitleTail")}
            </span>
          </h1>
          <p className="login-hero__description">{t("heroDescription")}</p>

          <div className="login-features">
            <div className="login-feature">
              <span aria-hidden="true" className="login-feature__icon">
                <TicketCheck size={17} strokeWidth={1.75} />
              </span>
              <div>
                <h2>{t("featureLifecycleTitle")}</h2>
                <p>{t("featureLifecycleDescription")}</p>
              </div>
            </div>
            <div className="login-feature">
              <span aria-hidden="true" className="login-feature__icon">
                <LockKeyhole size={17} strokeWidth={1.75} />
              </span>
              <div>
                <h2>{t("featureVisibilityTitle")}</h2>
                <p>{t("featureVisibilityDescription")}</p>
              </div>
            </div>
            <div className="login-feature">
              <span aria-hidden="true" className="login-feature__icon">
                <Sparkles size={17} strokeWidth={1.75} />
              </span>
              <div>
                <h2>{t("featureAiTitle")}</h2>
                <p>{t("featureAiDescription")}</p>
              </div>
            </div>
          </div>
        </div>

        <p className="login-brand-panel__footer">
          <span aria-hidden="true" className="login-brand-panel__dot" />
          {t("heroFooter")}
        </p>
      </aside>

      <main className="login-main">
        <LanguageSwitch />
        <div className="login-card">
          <header className="login-card__header">
            <p className="login-card__eyebrow">
              <ShieldCheck aria-hidden="true" size={14} strokeWidth={1.8} />
              {t("eyebrow")}
            </p>
            <h2>{t("heading")}</h2>
            <p className="login-card__intro">{t("intro")}</p>
          </header>

          <LoginForm />

          <section
            aria-labelledby="demo-accounts-heading"
            className="login-demo-accounts"
          >
            <div className="login-demo-accounts__heading">
              <h3 id="demo-accounts-heading">{t("demoAccountsHeading")}</h3>
            </div>
            <p className="login-demo-accounts__empty">
              {t("demoAccountsEmpty")}
            </p>
          </section>

          <aside className="login-notice" role="note">
            <LockKeyhole aria-hidden="true" size={15} strokeWidth={1.8} />
            <p>
              <strong>{t("noticeTitle")}: </strong>
              {t("notice")}
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
