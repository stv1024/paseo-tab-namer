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
export type LanguageChoice = "auto" | "paseo" | Language;
export type LanguageSources = {
  systemLanguage?: Language;
  // Existing RPC field always means the resolved Paseo locale.
  clientLanguage?: Language;
};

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

export function normalizeLanguage(tag?: string): Language {
  try {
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
  sources: LanguageSources = {},
): Language {
  if (choice === "auto") return sources.systemLanguage ?? "en";
  if (choice === "paseo") return sources.clientLanguage ?? "en";
  return choice;
}

export const LANGUAGE_MISMATCH =
  "无法确认标题语言。请检查客户端和主机的插件版本及设置后重试。";
