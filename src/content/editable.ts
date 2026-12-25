const ALLOWED_INPUT_TYPES = new Set(["", "text", "search", "email", "url"]);

export function isTextInput(el: Element): el is HTMLInputElement {
  if (!(el instanceof HTMLInputElement)) return false;
  if (el.disabled || el.readOnly) return false;
  const rawType = (el.getAttribute("type") ?? "text").trim().toLowerCase();
  return ALLOWED_INPUT_TYPES.has(rawType);
}

export function isEditableTextarea(el: Element): el is HTMLTextAreaElement {
  if (!(el instanceof HTMLTextAreaElement)) return false;
  return !el.disabled && !el.readOnly;
}

export function isContentEditableHost(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    return false;
  }
  if (
    el.getAttribute("aria-disabled") === "true" ||
    el.getAttribute("aria-readonly") === "true"
  ) {
    return false;
  }

  const ceAttr = el.getAttribute("contenteditable");
  if (ceAttr !== null) {
    const normalized = ceAttr.trim().toLowerCase();
    if (normalized === "false") return false;
    if (
      normalized === "" ||
      normalized === "true" ||
      normalized === "plaintext-only"
    ) {
      return true;
    }
  }

  if (el.isContentEditable) {
    return true;
  }

  if (el.getAttribute("role") === "textbox") {
    return true;
  }

  return false;
}

/**
 * Given a focused element or event target, resolves the editable field root
 * (input, textarea, or outermost contiguous contenteditable / role="textbox" host).
 */
export function findEditableRoot(target: EventTarget | null): HTMLElement | null {
  if (!target || !(target instanceof Node)) return null;

  const startEl =
    target instanceof HTMLElement ? target : target.parentElement;
  if (!startEl) return null;

  // Never attach to our own Shadow DOM host
  if (startEl.id === "x-helper-translator-host") return null;

  if (startEl instanceof HTMLInputElement) {
    return isTextInput(startEl) ? startEl : null;
  }
  if (startEl instanceof HTMLTextAreaElement) {
    return isEditableTextarea(startEl) ? startEl : null;
  }

  let current: HTMLElement | null = startEl;
  let editableRoot: HTMLElement | null = null;

  while (current) {
    if (current instanceof HTMLInputElement) {
      return isTextInput(current) ? current : null;
    }
    if (current instanceof HTMLTextAreaElement) {
      return isEditableTextarea(current) ? current : null;
    }
    if (isContentEditableHost(current)) {
      editableRoot = current;
    } else if (editableRoot) {
      // We exited the contiguous contenteditable subtree
      break;
    }
    current = current.parentElement;
  }

  return editableRoot;
}

export function getEditableText(el: HTMLElement): string {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    return el.value;
  }
  if (typeof el.innerText === "string" && el.innerText.length > 0) {
    return el.innerText;
  }
  return el.textContent ?? "";
}

export function hasNonEmptyText(el: HTMLElement): boolean {
  return getEditableText(el).trim().length > 0;
}
