export const languages = [
  "en",
  "zh-CN",
  "zh-TW",
  "ja",
  "ko",
  "de",
  "fr",
  "es",
  "pt-BR",
  "ru",
] as const;
export type Language = (typeof languages)[number];
export type LanguageChoice = "auto" | Language;

export const languageNames: Record<Language, string> = {
  en: "English",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  ja: "日本語",
  ko: "한국어",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
  "pt-BR": "Português (Brasil)",
  ru: "Русский",
};

// Only the client resolves a device locale, and only when the host explicitly
// reports system mode. SDK 0.16–0.22 generally gives us the resolved app
// locale. "en" may mean explicit English or a fallback. Never second-guess it.
export function clientLanguage(
  locale?: string,
  systemLocale?: () => string | undefined,
): Language {
  try {
    const tag = locale === "system" ? systemLocale?.() : locale;
    if (!tag) return "en";
    // Some mobile runtimes expose getCanonicalLocales but not Intl.Locale.
    const [canonical] = Intl.getCanonicalLocales(
      tag.trim().replaceAll("_", "-"),
    );
    const [language, second, third] = canonical.split("-");
    const script = second?.length === 4 ? second : undefined;
    const next = script ? third : second;
    const region =
      next && /^([A-Z]{2}|[0-9]{3})$/.test(next) ? next : undefined;
    switch (language) {
      case "zh":
        if (script)
          return script === "Hant"
            ? "zh-TW"
            : script === "Hans"
              ? "zh-CN"
              : "en";
        return ["HK", "MO", "TW"].includes(region ?? "") ? "zh-TW" : "zh-CN";
      case "pt":
        return !region || region === "BR" ? "pt-BR" : "en";
      case "ja":
      case "ko":
      case "de":
      case "fr":
      case "es":
      case "ru":
        return language;
      default:
        return "en";
    }
  } catch {
    return "en";
  }
}

export function outputLanguage(
  choice: LanguageChoice,
  client?: Language,
): Language {
  return choice === "auto" ? (client ?? "en") : choice;
}
