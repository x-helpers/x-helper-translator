import {
  localStorageGet,
  localStorageSet,
  storageGet,
  storageSet,
} from "./browser-api";
import { SOURCE_LANGUAGES, TARGET_LANGUAGES } from "./languages";
import {
  PROVIDERS,
  getProvider,
  isProviderId,
  type ProviderConfig,
  type ProviderId,
} from "./providers";
import { DEFAULT_SHORTCUT, normalizeShortcut } from "./shortcut";

export type { ProviderId } from "./providers";

export type IconStyle = "dot" | "xt" | "addon";
export type IconPlacement = "inside" | "outside";
/** "auto" follows the text direction: right for LTR fields, left for RTL. */
export type IconX = "auto" | "left" | "center" | "right";
export type IconY = "top" | "middle" | "bottom";

export interface AppearanceSettings {
  iconStyle: IconStyle;
  dotColor: string;
  dotBorderColor: string;
  iconPlacement: IconPlacement;
  iconX: IconX;
  iconY: IconY;
}

export interface ExtensionSettings extends AppearanceSettings {
  enabled: boolean;
  sourceLang: string;
  targetLang: string;
  provider: ProviderId;
  providerConfig: Partial<Record<ProviderId, ProviderConfig>>;
  /** Kept in this browser only (storage.local), never in browser sync. */
  apiKeys: Partial<Record<ProviderId, string>>;
  disabledSites: string[];
  enableShortcut: boolean;
  shortcut: string;
  googleClientId: string;
}

export const SETTINGS_STORAGE_KEY = "xLiveTranslatorSettings";
export const API_KEYS_STORAGE_KEY = "xLiveTranslatorApiKeys";

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  sourceLang: "auto",
  targetLang: "en",
  provider: "google",
  providerConfig: {},
  apiKeys: {},
  disabledSites: [],
  enableShortcut: true,
  shortcut: DEFAULT_SHORTCUT,
  iconStyle: "dot",
  dotColor: "#ef4444",
  dotBorderColor: "#ffffff",
  iconPlacement: "inside",
  iconX: "auto",
  iconY: "top",
  googleClientId: "",
};

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function color(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
    ? value.toLowerCase()
    : fallback;
}

export function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

/** Converts the flat provider fields used by version 1.0.0. */
function migrateLegacy(raw: Raw): Raw {
  if (
    !("openaiApiKey" in raw) &&
    !("openaiBaseUrl" in raw) &&
    !("libreTranslateUrl" in raw)
  ) {
    return raw;
  }
  const next: Raw = { ...raw };
  const config: Raw = isRecord(raw.providerConfig)
    ? { ...raw.providerConfig }
    : {};
  const keys: Raw = isRecord(raw.apiKeys) ? { ...raw.apiKeys } : {};

  const baseUrl = str(raw.openaiBaseUrl);
  const isOfficial =
    !baseUrl || baseUrl.startsWith("https://api.openai.com/");
  const target: ProviderId = isOfficial ? "openai" : "custom";
  const openaiKey = str(raw.openaiApiKey);
  if (openaiKey || !isOfficial) {
    config[target] ??= { model: str(raw.openaiModel), baseUrl };
    if (openaiKey) keys[target] ??= openaiKey;
  }
  if (raw.provider === "openai") next.provider = target;

  const libreUrl = str(raw.libreTranslateUrl);
  if (libreUrl) config.libretranslate ??= { baseUrl: libreUrl };
  const libreKey = str(raw.libreTranslateApiKey);
  if (libreKey) keys.libretranslate ??= libreKey;

  next.providerConfig = config;
  next.apiKeys = keys;
  return next;
}

/** Fills defaults and drops anything unknown or invalid. */
export function normalizeSettings(input: unknown): ExtensionSettings {
  const raw = migrateLegacy(isRecord(input) ? input : {});
  const d = DEFAULT_SETTINGS;

  const providerConfig: ExtensionSettings["providerConfig"] = {};
  const apiKeys: ExtensionSettings["apiKeys"] = {};
  const rawConfig = isRecord(raw.providerConfig) ? raw.providerConfig : {};
  const rawKeys = isRecord(raw.apiKeys) ? raw.apiKeys : {};
  for (const info of PROVIDERS) {
    const entry = rawConfig[info.id];
    if (isRecord(entry)) {
      const baseUrl = str(entry.baseUrl);
      const clean: ProviderConfig = {
        model: str(entry.model),
        baseUrl: info.baseUrlEditable && isHttpUrl(baseUrl) ? baseUrl : "",
        region: info.regionEditable ? str(entry.region) : "",
      };
      if (clean.model || clean.baseUrl || clean.region) {
        providerConfig[info.id] = clean;
      }
    }
    const key = str(rawKeys[info.id]);
    if (key) apiKeys[info.id] = key;
  }

  const iconPlacement = oneOf(
    raw.iconPlacement,
    ["inside", "outside"] as const,
    d.iconPlacement
  );
  const iconY = oneOf(raw.iconY, ["top", "middle", "bottom"] as const, d.iconY);
  let iconX = oneOf(
    raw.iconX,
    ["auto", "left", "center", "right"] as const,
    d.iconX
  );
  // Outside + middle + center would sit on top of the text, not outside it.
  if (iconPlacement === "outside" && iconY === "middle" && iconX === "center") {
    iconX = "right";
  }

  const sites = Array.isArray(raw.disabledSites) ? raw.disabledSites : [];

  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : d.enabled,
    sourceLang: SOURCE_LANGUAGES.some((l) => l.code === raw.sourceLang)
      ? (raw.sourceLang as string)
      : d.sourceLang,
    targetLang: TARGET_LANGUAGES.some((l) => l.code === raw.targetLang)
      ? (raw.targetLang as string)
      : d.targetLang,
    provider: isProviderId(raw.provider) ? raw.provider : d.provider,
    providerConfig,
    apiKeys,
    disabledSites: Array.from(
      new Set(sites.map((s) => str(s).toLowerCase()).filter(Boolean))
    ),
    enableShortcut:
      typeof raw.enableShortcut === "boolean"
        ? raw.enableShortcut
        : d.enableShortcut,
    shortcut: normalizeShortcut(raw.shortcut),
    iconStyle: oneOf(raw.iconStyle, ["dot", "xt", "addon"] as const, d.iconStyle),
    dotColor: color(raw.dotColor, d.dotColor),
    dotBorderColor: color(raw.dotBorderColor, d.dotBorderColor),
    iconPlacement,
    iconX,
    iconY,
    googleClientId: str(raw.googleClientId),
  };
}

/** The provider's saved settings with its defaults filled in. */
export function resolveProviderConfig(
  settings: Pick<ExtensionSettings, "providerConfig">,
  id: ProviderId
): ProviderConfig {
  const info = getProvider(id);
  const saved = settings.providerConfig[id];
  return {
    model: saved?.model || info.models[0] || "",
    baseUrl: saved?.baseUrl || info.baseUrl,
    region: saved?.region || "",
  };
}

export async function loadSettings(): Promise<ExtensionSettings> {
  const [data, local] = await Promise.all([
    storageGet(SETTINGS_STORAGE_KEY),
    localStorageGet(API_KEYS_STORAGE_KEY),
  ]);
  const settings = normalizeSettings(data[SETTINGS_STORAGE_KEY]);
  const localKeys = normalizeSettings({
    apiKeys: local[API_KEYS_STORAGE_KEY],
  }).apiKeys;
  return { ...settings, apiKeys: { ...settings.apiKeys, ...localKeys } };
}

async function writeSettings(settings: ExtensionSettings): Promise<void> {
  const { apiKeys, ...rest } = settings;
  // Keys first: if the second write fails, a migrated key is not lost.
  await localStorageSet({ [API_KEYS_STORAGE_KEY]: apiKeys });
  await storageSet({ [SETTINGS_STORAGE_KEY]: rest });
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs read-modify-write updates one after another so none is lost. */
export function updateSettings(
  change: (current: ExtensionSettings) => Partial<ExtensionSettings>
): Promise<ExtensionSettings> {
  const run = queue.then(async () => {
    const current = await loadSettings();
    const next = normalizeSettings({ ...current, ...change(current) });
    await writeSettings(next);
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}

export function saveSettings(
  partial: Partial<ExtensionSettings>
): Promise<ExtensionSettings> {
  return updateSettings(() => partial);
}

export function isSiteDisabled(
  settings: ExtensionSettings,
  hostname: string
): boolean {
  const normalized = hostname.trim().toLowerCase();
  if (!normalized) return false;
  return settings.disabledSites.includes(normalized);
}

export function setSiteDisabled(
  hostname: string,
  disabled: boolean
): Promise<ExtensionSettings> {
  const normalized = hostname.trim().toLowerCase();
  return updateSettings((current) => {
    if (!normalized) return {};
    const set = new Set(current.disabledSites);
    if (disabled) set.add(normalized);
    else set.delete(normalized);
    return { disabledSites: Array.from(set) };
  });
}
