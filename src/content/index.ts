import {
  addRuntimeMessageListener,
  addStorageChangedListener,
  runtimeSendMessage,
} from "../shared/browser-api";
import {
  isTriggerTranslateCommandMessage,
  type TranslateRequestMessage,
  type TranslateResponse,
} from "../shared/messages";
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  isSiteDisabled,
  loadSettings,
  normalizeSettings,
  type ExtensionSettings,
} from "../shared/settings";
import {
  findEditableRoot,
  getEditableText,
  hasNonEmptyText,
} from "./editable";
import { FloatingTranslateUI } from "./floating-ui";
import {
  UndoHistory,
  applyTranslationWithUndo,
  undoTranslation,
} from "./replacer";

const BLUR_GRACE_MS = 180;

let settings: ExtensionSettings = DEFAULT_SETTINGS;
let activeEl: HTMLElement | null = null;
let blurTimer: number | null = null;
let isTranslating = false;

const undoHistory = new UndoHistory();

const ui = new FloatingTranslateUI({
  onTranslateClick: () => {
    void translateActiveField();
  },
  onUndoClick: () => {
    if (!activeEl) return;
    if (undoTranslation(activeEl, undoHistory)) {
      ui.setUndoVisible(false);
      ui.clearError();
      refreshVisibility(activeEl);
    }
  },
});

function isExtensionActiveOnPage(): boolean {
  if (!settings.enabled) return false;
  const host = window.location.hostname;
  if (host && isSiteDisabled(settings, host)) return false;
  return true;
}

function cancelPendingBlur(): void {
  if (blurTimer !== null) {
    window.clearTimeout(blurTimer);
    blurTimer = null;
  }
}

function refreshVisibility(el: HTMLElement | null): void {
  if (!el || !isExtensionActiveOnPage() || !el.isConnected) {
    ui.hide();
    return;
  }
  if (!hasNonEmptyText(el)) {
    undoHistory.clear(el);
    ui.hide();
    return;
  }
  ui.showFor(el, { showUndo: undoHistory.canUndo(el) });
}

async function translateActiveField(): Promise<void> {
  if (isTranslating) return;
  if (!isExtensionActiveOnPage()) return;

  const target =
    activeEl && activeEl.isConnected
      ? activeEl
      : findEditableRoot(document.activeElement);
  if (!target) return;

  activeEl = target;
  const text = getEditableText(target);
  if (!text.trim()) {
    ui.hide();
    return;
  }

  isTranslating = true;
  ui.clearError();
  ui.showFor(target, { showUndo: false });
  ui.setState("loading");

  try {
    const req: TranslateRequestMessage = {
      type: "TRANSLATE_TEXT",
      text,
    };
    const response = await runtimeSendMessage<TranslateResponse>(req);
    if (!response || !response.ok) {
      throw new Error(response?.error || "Translation failed.");
    }

    if (target.isConnected) {
      applyTranslationWithUndo(target, response.translatedText, undoHistory);
      ui.showFor(target, { showUndo: true });
    }
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Translation failed. Try again.";
    ui.showError(msg);
  } finally {
    isTranslating = false;
    ui.setState("idle");
  }
}

function handleFocusIn(e: FocusEvent): void {
  cancelPendingBlur();
  const root = findEditableRoot(e.target);
  activeEl = root;
  refreshVisibility(root);
}

function handleInput(e: Event): void {
  const root = findEditableRoot(e.target) ?? activeEl;
  if (!root) return;
  activeEl = root;
  if (!undoHistory.canUndo(root)) {
    undoHistory.clear(root);
  }
  refreshVisibility(root);
}

function handleFocusOut(): void {
  cancelPendingBlur();
  blurTimer = window.setTimeout(() => {
    blurTimer = null;
    if (isTranslating) return;
    const focusedRoot = findEditableRoot(document.activeElement);
    if (focusedRoot) {
      activeEl = focusedRoot;
      refreshVisibility(focusedRoot);
      return;
    }
    activeEl = null;
    ui.hide();
  }, BLUR_GRACE_MS);
}

function handleKeyDown(e: KeyboardEvent): void {
  if (!settings.enableShortcut) return;
  if (
    e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    e.key.toLowerCase() === "t"
  ) {
    const root = findEditableRoot(document.activeElement) ?? activeEl;
    if (root && hasNonEmptyText(root) && isExtensionActiveOnPage()) {
      e.preventDefault();
      activeEl = root;
      void translateActiveField();
    }
  }
}

function init(): void {
  void loadSettings().then((loaded) => {
    settings = loaded;
    const current = findEditableRoot(document.activeElement);
    if (current) {
      activeEl = current;
      refreshVisibility(current);
    }
  });

  addStorageChangedListener((changes) => {
    const change = changes[SETTINGS_STORAGE_KEY];
    if (!change) return;
    settings = normalizeSettings(
      change.newValue as Partial<ExtensionSettings> | undefined
    );
    if (!isExtensionActiveOnPage()) {
      ui.hide();
    } else if (activeEl) {
      refreshVisibility(activeEl);
    }
  });

  addRuntimeMessageListener((message) => {
    if (isTriggerTranslateCommandMessage(message)) {
      void translateActiveField();
      return { ok: true };
    }
    return undefined;
  });

  document.addEventListener("focusin", handleFocusIn, true);
  document.addEventListener("input", handleInput, true);
  document.addEventListener("keyup", handleInput, true);
  document.addEventListener("focusout", handleFocusOut, true);
  document.addEventListener("keydown", handleKeyDown, true);
}

init();
