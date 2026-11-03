export type Locale = "en" | "zh-CN";

type LanguagePreference = {
  language: Locale;
  quality: number;
  position: number;
};

function matchLanguagePreference(value: string): Locale | undefined {
  const language = value.trim().toLowerCase();

  if (language === "zh" || language.startsWith("zh-")) {
    return "zh-CN";
  }
  if (language === "en" || language.startsWith("en-")) {
    return "en";
  }
  return undefined;
}

function parsePreference(
  value: string,
  position: number,
): LanguagePreference | undefined {
  const [range, ...parameters] = value.split(";");
  if (!range) return undefined;

  const qualityParameter = parameters.find((parameter) =>
    /^\s*q\s*=/i.test(parameter),
  );
  const qualityValue = qualityParameter?.split("=")[1]?.trim();
  const quality = qualityValue === undefined ? 1 : Number(qualityValue);
  if (!Number.isFinite(quality) || quality <= 0 || quality > 1)
    return undefined;

  const language = matchLanguagePreference(range);
  if (!language) return undefined;
  return { language, quality, position };
}

export function resolveLocale(
  savedPreference: string | undefined,
  acceptLanguage: string | null | undefined,
): Locale {
  if (savedPreference === "zh-CN" || savedPreference === "en") {
    return savedPreference;
  }

  const preferences = (acceptLanguage ?? "")
    .split(",")
    .map(parsePreference)
    .filter(
      (preference): preference is LanguagePreference =>
        preference !== undefined,
    )
    .sort(
      (left, right) =>
        right.quality - left.quality || left.position - right.position,
    );

  return preferences[0]?.language ?? "en";
}
