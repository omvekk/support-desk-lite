import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/language-switch";
import { LocaleDraftFixture } from "./locale-draft-fixture";

export default async function LocaleDraftFixturePage() {
  if (process.env.E2E_ENABLE_FIXTURES !== "true") notFound();

  const t = await getTranslations("draftFixture");

  return (
    <main>
      <LanguageSwitch />
      <h1>{t("heading")}</h1>
      <LocaleDraftFixture
        internalLabel={t("internalLabel")}
        publicLabel={t("publicLabel")}
      />
    </main>
  );
}
