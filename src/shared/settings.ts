import { storageGet, storageSet } from "./browser-api";

export type ProviderId = "google" | "openai" | "libretranslate";

export interface ExtensionSettings {
  enabled: boolean;
  sourceLang: string;
  targetLang: string;
  provider: ProviderId;
  openaiBaseUrl: string;
  openaiApiKey: string;
  openaiModel: string;
  libreTranslateUrl: string;
  libreTranslateApiKey: string;
  disabledSites: string[];
  enableShortcut: boolean;
}

export const SETTINGS_STORAGE_KEY = "xLiveTranslatorSettings";

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  sourceLang: "auto",
  targetLang: "en",
  provider: "google",
  openaiBaseUrl: "https://api.openai.com/v1",
  openaiApiKey: "",
  openaiModel: "gpt-4o-mini",
  libreTranslateUrl: "https://libretranslate.com/translate",
  libreTranslateApiKey: "",
  disabledSites: [],
  enableShortcut: true,
};

export function normalizeSettings(
  raw: Partial<ExtensionSettings> | undefined | null
): ExtensionSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  const validProviders: ProviderId[] = ["google", "openai", "libretranslate"];
  if (!validProviders.includes(merged.provider)) {
    merged.provider = "google";
  }
  merged.disabledSites = Array.isArray(merged.disabledSites)
    ? Array.from(
        new Set(
          merged.disabledSites
            .filter((s): s is string => typeof s === "string")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
        )
      )
    : [];
  merged.openaiBaseUrl =
    (merged.openaiBaseUrl || DEFAULT_SETTINGS.openaiBaseUrl).trim();
  merged.openaiModel =
    (merged.openaiModel || DEFAULT_SETTINGS.openaiModel).trim();
  merged.libreTranslateUrl =
    (merged.libreTranslateUrl || DEFAULT_SETTINGS.libreTranslateUrl).trim();
  return merged;
}

export async function loadSettings(): Promise<ExtensionSettings> {
  const data = await storageGet(SETTINGS_STORAGE_KEY);
  const stored = data[SETTINGS_STORAGE_KEY] as
    | Partial<ExtensionSettings>
    | undefined;
  return normalizeSettings(stored);
}

export async function saveSettings(
  partial: Partial<ExtensionSettings>
): Promise<ExtensionSettings> {
  const current = await loadSettings();
  const next = normalizeSettings({ ...current, ...partial });
  await storageSet({ [SETTINGS_STORAGE_KEY]: next });
  return next;
}

export function isSiteDisabled(
  settings: ExtensionSettings,
  hostname: string
): boolean {
  const normalized = hostname.trim().toLowerCase();
  if (!normalized) return false;
  return settings.disabledSites.includes(normalized);
}

export async function setSiteDisabled(
  hostname: string,
  disabled: boolean
): Promise<ExtensionSettings> {
  const normalized = hostname.trim().toLowerCase();
  const current = await loadSettings();
  if (!normalized) return current;

  const set = new Set(current.disabledSites);
  if (disabled) {
    set.add(normalized);
  } else {
    set.delete(normalized);
  }
  return saveSettings({ disabledSites: Array.from(set) });
}
