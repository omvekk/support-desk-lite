import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { languageCookieName } from "./constants";
import { resolveLocale } from "./locale";
import enMessages from "./messages/en.json";
import zhCNMessages from "./messages/zh-CN.json";

export default getRequestConfig(async () => {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const locale = resolveLocale(
    cookieStore.get(languageCookieName)?.value,
    headerStore.get("accept-language"),
  );

  return {
    locale,
    messages: locale === "zh-CN" ? zhCNMessages : enMessages,
  };
});
