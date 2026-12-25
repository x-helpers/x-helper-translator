/**
 * Lightweight cross-browser wrapper supporting both Firefox (`browser`) and Chrome (`chrome`).
 */

interface BrowserLike {
  storage?: typeof chrome.storage;
  runtime?: typeof chrome.runtime;
  tabs?: typeof chrome.tabs;
  commands?: typeof chrome.commands;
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

export async function tabsSendMessage<T = unknown>(
  tabId: number,
  message: unknown
): Promise<T> {
  const tabs = getApi().tabs;
  if (!tabs?.sendMessage) {
    throw new Error("Extension tabs API is unavailable.");
  }
  return promisifyCallback<T>((cb) => tabs.sendMessage(tabId, message, cb));
}

export async function openOptionsPage(): Promise<void> {
  const runtime = getApi().runtime;
  if (!runtime?.openOptionsPage) return;
  await promisifyCallback<void>((cb) =>
    runtime.openOptionsPage(() => cb(undefined))
  );
}

export function addCommandListener(
  listener: (command: string) => void
): () => void {
  const onCommand = getApi().commands?.onCommand;
  if (!onCommand) return () => {};
  onCommand.addListener(listener);
  return () => onCommand.removeListener(listener);
}
