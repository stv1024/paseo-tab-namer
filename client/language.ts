import {
  LANGUAGE_MISMATCH,
  normalizeLanguage,
  type Language,
  type LanguageChoice,
  type LanguageSources,
} from "../shared/language";

type Device = {
  navigator?: { languages?: readonly string[]; language?: string };
  Intl?: { DateTimeFormat(): { resolvedOptions(): { locale: string } } };
};

// The SDK may already have reduced de-DE or zh-TW to English. Read only
// the presenting device's first preference, never a daemon default.
export function systemLanguage(device: Device = globalThis): Language {
  try {
    const nav = device.navigator;
    return normalizeLanguage(
      nav?.languages?.[0] ||
        nav?.language ||
        device.Intl?.DateTimeFormat().resolvedOptions().locale,
    );
  } catch {
    return "en";
  }
}

// Capture the selected source at submission, not when opening the popover.
export function requestLanguages(
  choice: LanguageChoice,
  paseo: Language,
): LanguageSources {
  if (choice === "auto") return { systemLanguage: systemLanguage() };
  if (choice === "paseo") return { clientLanguage: paseo };
  return {};
}

export function verifyLanguage(expected: Language, actual?: Language) {
  if (actual !== expected) throw new Error(LANGUAGE_MISMATCH);
}
