export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
}

export const TARGET_LANGUAGES: readonly LanguageOption[] = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "fa", name: "Persian", nativeName: "فارسی" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
  { code: "zh-CN", name: "Chinese (Simplified)", nativeName: "中文" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
] as const;

export const SOURCE_LANGUAGES: readonly LanguageOption[] = [
  { code: "auto", name: "Auto-detect", nativeName: "Auto" },
  ...TARGET_LANGUAGES,
] as const;

export function getLanguageName(code: string): string {
  const found = SOURCE_LANGUAGES.find((l) => l.code === code);
  return found ? found.name : code;
}
