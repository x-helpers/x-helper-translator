/**
 * Lightweight cross-browser wrapper supporting both Firefox (`browser`) and Chrome (`chrome`).
 */

interface BrowserLike {
  storage?: typeof chrome.storage;
  runtime?: typeof chrome.runtime;
  tabs?: typeof chrome.tabs;
  identity?: typeof chrome.identity;
}

function getApi(): BrowserLike {
  const g = globalThis as unknown as {
    browser?: BrowserLike;
    chrome?: BrowserLike;
  };
  return g.browser ?? g.chrome ?? {};
}

function promisifyCallback<T>(
  executor: (cb: (result: T) => void) => unknown
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    try {
      const maybePromise = executor((result: T) => {
        const runtime = getApi().runtime;
        const lastError = runtime?.lastError;
        if (lastError) {
          reject(new Error(lastError.message || "Extension API error"));
          return;
        }
        resolve(result);
      });
      if (
        maybePromise &&
        typeof (maybePromise as Promise<T>).then === "function"
      ) {
        (maybePromise as Promise<T>).then(resolve, reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

async function getFromArea(
  area: chrome.storage.StorageArea,
  keys: string | string[] | Record<string, unknown> | null
): Promise<Record<string, unknown>> {
  return promisifyCallback<Record<string, unknown>>((cb) =>
    area.get(keys as string[], cb)
  );
}

async function setInArea(
  area: chrome.storage.StorageArea,
  items: Record<string, unknown>
): Promise<void> {
  await promisifyCallback<void>((cb) => area.set(items, () => cb(undefined)));
}

export async function storageGet(
  keys: string | string[] | Record<string, unknown> | null
): Promise<Record<string, unknown>> {
  const storage = getApi().storage;
  if (!storage) return {};

  if (storage.sync) {
    try {
      return await getFromArea(storage.sync, keys);
    } catch {
      // Fallback to local storage when sync is unavailable
    }
  }
  if (storage.local) {
    return await getFromArea(storage.local, keys);
  }
  return {};
}

export async function storageSet(
  items: Record<string, unknown>
): Promise<void> {
  const storage = getApi().storage;
  if (!storage) return;

  if (storage.sync) {
    try {
      await setInArea(storage.sync, items);
      return;
    } catch {
      // Fallback to local storage when sync is unavailable
    }
  }
  if (storage.local) {
    await setInArea(storage.local, items);
  }
}

/** Storage that stays in this browser and is never synced. */
export async function localStorageGet(
  key: string
): Promise<Record<string, unknown>> {
  const local = getApi().storage?.local;
  return local ? getFromArea(local, key) : {};
}

export async function localStorageSet(
  items: Record<string, unknown>
): Promise<void> {
  const local = getApi().storage?.local;
  if (local) await setInArea(local, items);
}

export function addStorageChangedListener(
  listener: (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string
  ) => void
): () => void {
  const onChanged = getApi().storage?.onChanged;
  if (!onChanged) return () => {};
  onChanged.addListener(listener);
  return () => onChanged.removeListener(listener);
}

export async function runtimeSendMessage<T = unknown>(
  message: unknown
): Promise<T> {
  const runtime = getApi().runtime;
  if (!runtime?.sendMessage) {
    throw new Error("Extension runtime messaging is unavailable.");
  }
  return promisifyCallback<T>((cb) => runtime.sendMessage(message, cb));
}

export function addRuntimeMessageListener(
  handler: (
    message: unknown,
    sender: chrome.runtime.MessageSender
  ) => Promise<unknown> | unknown
): () => void {
  const onMessage = getApi().runtime?.onMessage;
  if (!onMessage) return () => {};

  const wrapped = (
    message: unknown,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void
  ): boolean | void => {
    try {
      const result = handler(message, sender);
      if (result === undefined) {
        return;
      }
      if (result && typeof (result as Promise<unknown>).then === "function") {
        (result as Promise<unknown>).then(
          (val) => sendResponse(val),
          (err: unknown) =>
            sendResponse({
              ok: false,
              error: err instanceof Error ? err.message : String(err),
            })
        );
        return true;
      }
      sendResponse(result);
    } catch (err) {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  onMessage.addListener(wrapped);
  return () => onMessage.removeListener(wrapped);
}

export async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = getApi().tabs;
  if (!tabs?.query) return null;
  const list = await promisifyCallback<chrome.tabs.Tab[]>((cb) =>
    tabs.query({ active: true, currentWindow: true }, cb)
  );
  return list?.[0] ?? null;
}

export async function getActiveTabHostname(): Promise<string | null> {
  try {
    const tab = await getActiveTab();
    if (!tab?.url) return null;
    const url = new URL(tab.url);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** Opens the options page, optionally on one tab such as "donate". */
export async function openOptionsPage(section?: string): Promise<void> {
  const { runtime, tabs } = getApi();
  if (!runtime) return;
  if (section && tabs?.create) {
    const url = runtime.getURL(`options/options.html#${section}`);
    await promisifyCallback<unknown>((cb) => tabs.create({ url }, cb));
    return;
  }
  await promisifyCallback<void>((cb) =>
    runtime.openOptionsPage(() => cb(undefined))
  );
}

export function getExtensionVersion(): string {
  return getApi().runtime?.getManifest?.().version ?? "";
}

/** Firefox for Android has no sign-in window for extensions. */
export function canSignIn(): boolean {
  return typeof getApi().identity?.launchWebAuthFlow === "function";
}

export function getAuthRedirectUrl(): string {
  return getApi().identity?.getRedirectURL?.() ?? "";
}

/** Opens a sign-in window and resolves with the final redirect URL. */
export async function launchWebAuthFlow(url: string): Promise<string> {
  const identity = getApi().identity;
  if (!identity?.launchWebAuthFlow) {
    throw new Error("Sign-in is not available in this browser.");
  }
  const result = await promisifyCallback<string | undefined>((cb) =>
    identity.launchWebAuthFlow({ url, interactive: true }, cb)
  );
  if (!result) throw new Error("Google sign-in was cancelled.");
  return result;
}
