import {
  normalizeSettings,
  resolveProviderConfig,
  type ExtensionSettings,
} from "./settings";
import { PROVIDERS } from "./providers";

const APP_ID = "x-helper-translator";
/** Files exported before the extension was renamed. */
const OLD_APP_ID = "x-translator";
const FORMAT_VERSION = 1;

export function serializeSettings(
  settings: ExtensionSettings,
  includeKeys: boolean,
  now: Date = new Date()
): string {
  const { apiKeys, ...rest } = settings;
  return (
    JSON.stringify(
      {
        app: APP_ID,
        version: FORMAT_VERSION,
        exportedAt: now.toISOString(),
        settings: includeKeys ? { ...rest, apiKeys } : rest,
      },
      null,
      2
    ) + "\n"
  );
}

/**
 * Reads a backup made by serializeSettings. API keys that are not in the
 * backup stay as they are in this browser.
 */
export function parseBackup(
  json: string,
  current: ExtensionSettings
): ExtensionSettings {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  const record = data as {
    app?: unknown;
    version?: unknown;
    settings?: unknown;
  } | null;
  if (
    typeof record !== "object" ||
    record === null ||
    (record.app !== APP_ID && record.app !== OLD_APP_ID) ||
    typeof record.settings !== "object" ||
    record.settings === null
  ) {
    throw new Error("This is not an x-helper-translator settings file.");
  }
  if (typeof record.version !== "number" || record.version > FORMAT_VERSION) {
    throw new Error(
      "This file was made by a newer version of the extension. Update it first."
    );
  }

  const next = normalizeSettings(record.settings);
  for (const { id, baseUrlEditable } of PROVIDERS) {
    if (next.apiKeys[id] || !current.apiKeys[id]) continue;
    // Never send a saved key to a server address that came from the file.
    const sameServer =
      !baseUrlEditable ||
      resolveProviderConfig(next, id).baseUrl ===
        resolveProviderConfig(current, id).baseUrl;
    if (sameServer) next.apiKeys[id] = current.apiKeys[id];
  }
  return next;
}
