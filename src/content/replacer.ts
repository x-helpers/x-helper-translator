import { getEditableText } from "./editable";

export interface UndoEntry {
  originalText: string;
  translatedText: string;
}

export class UndoHistory {
  private readonly map = new WeakMap<HTMLElement, UndoEntry>();

  record(el: HTMLElement, originalText: string, translatedText: string): void {
    this.map.set(el, { originalText, translatedText });
  }

  get(el: HTMLElement): UndoEntry | undefined {
    return this.map.get(el);
  }

  canUndo(el: HTMLElement): boolean {
    const entry = this.map.get(el);
    if (!entry) return false;
    return getEditableText(el).trim() === entry.translatedText.trim();
  }

  clear(el: HTMLElement): void {
    this.map.delete(el);
  }
}

function createInputEvent(
  type: "beforeinput" | "input",
  data: string
): Event {
  if (typeof InputEvent === "function") {
    try {
      return new InputEvent(type, {
        bubbles: true,
        cancelable: type === "beforeinput",
        inputType: "insertReplacementText",
        data,
      });
    } catch {
      // Fallback to generic Event if constructor fails in older environments
    }
  }
  return new Event(type, {
    bubbles: true,
    cancelable: type === "beforeinput",
  });
}

export function replaceInputOrTextarea(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;

  const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (nativeSetter) {
    nativeSetter.call(el, nextValue);
  } else {
    el.value = nextValue;
  }

  el.dispatchEvent(createInputEvent("input", nextValue));
  el.dispatchEvent(new Event("change", { bubbles: true }));

  try {
    const len = nextValue.length;
    el.setSelectionRange(len, len);
  } catch {
    // Some input types (e.g. email) throw on setSelectionRange
  }
}

export function placeCaretAtEnd(el: HTMLElement): void {
  try {
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  } catch {
    // Ignore selection errors in detached/restricted contexts
  }
}

export function replaceContentEditable(
  el: HTMLElement,
  nextValue: string
): void {
  el.focus();

  const selection = window.getSelection();
  if (selection) {
    const range = document.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  let appliedWithExecCommand = false;
  if (typeof document.execCommand === "function") {
    try {
      const ok = document.execCommand("insertText", false, nextValue);
      if (ok && getEditableText(el).trim() === nextValue.trim()) {
        appliedWithExecCommand = true;
      }
    } catch {
      appliedWithExecCommand = false;
    }
  }

  if (!appliedWithExecCommand) {
    el.dispatchEvent(createInputEvent("beforeinput", nextValue));
    el.textContent = nextValue;
    el.dispatchEvent(createInputEvent("input", nextValue));
  }

  placeCaretAtEnd(el);
}

export function replaceEditableText(el: HTMLElement, nextValue: string): void {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    replaceInputOrTextarea(el, nextValue);
  } else {
    replaceContentEditable(el, nextValue);
  }
}

export function applyTranslationWithUndo(
  el: HTMLElement,
  translatedText: string,
  history: UndoHistory
): void {
  const originalText = getEditableText(el);
  replaceEditableText(el, translatedText);
  history.record(el, originalText, translatedText);
}

export function undoTranslation(
  el: HTMLElement,
  history: UndoHistory
): boolean {
  const entry = history.get(el);
  if (!entry) return false;
  replaceEditableText(el, entry.originalText);
  history.clear(el);
  return true;
}
