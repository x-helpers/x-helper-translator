/**
 * Shortcuts are stored as "Ctrl+Alt+Shift+Meta+<KeyboardEvent.code>".
 * Using the physical key code keeps them working on Persian, Arabic, Russian
 * and other layouts where pressing the T key does not produce the letter "t".
 */
export const DEFAULT_SHORTCUT = "Alt+Shift+KeyT";

const MODIFIERS = ["Ctrl", "Alt", "Shift", "Meta"] as const;
const MODIFIER_CODES = /^(Control|Alt|Shift|Meta|OS)(Left|Right)?$/;
const KEY_CODE = /^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-9]|2[0-4])|Numpad\w+|Arrow(Up|Down|Left|Right)|Space|Enter|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Home|End|PageUp|PageDown|Insert)$/;
const EDITING_KEYS = new Set(["KeyA", "KeyC", "KeyV", "KeyX", "KeyY", "KeyZ"]);

type KeyLike = Pick<
  KeyboardEvent,
  "ctrlKey" | "altKey" | "shiftKey" | "metaKey" | "code"
>;

function build(e: KeyLike): string {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  if (e.metaKey) parts.push("Meta");
  parts.push(e.code);
  return parts.join("+");
}

export function isModifierOnly(e: Pick<KeyboardEvent, "code">): boolean {
  return MODIFIER_CODES.test(e.code);
}

/** Returns a problem description, or null when the shortcut can be used. */
export function shortcutProblem(shortcut: string): string | null {
  const parts = shortcut.split("+");
  const code = parts.pop() ?? "";
  if (!KEY_CODE.test(code)) return "That key can't be used in a shortcut.";
  if (
    parts.some((p) => !(MODIFIERS as readonly string[]).includes(p)) ||
    new Set(parts).size !== parts.length
  ) {
    return "That key combination isn't valid.";
  }
  const strong = parts.filter((p) => p !== "Shift");
  if (strong.length === 0 && !/^F\d+$/.test(code)) {
    return "Add Ctrl, Alt or Cmd, so normal typing doesn't trigger it.";
  }
  if (
    parts.length === 1 &&
    (parts[0] === "Ctrl" || parts[0] === "Meta") &&
    EDITING_KEYS.has(code)
  ) {
    return "That one is used for copy, paste, undo or select all.";
  }
  return null;
}

export function shortcutFromEvent(e: KeyLike): string {
  return build(e);
}

export function matchesShortcut(e: KeyLike, shortcut: string): boolean {
  return build(e) === shortcut;
}

export function normalizeShortcut(value: unknown): string {
  if (typeof value !== "string" || shortcutProblem(value)) {
    return DEFAULT_SHORTCUT;
  }
  const parts = value.split("+");
  const code = parts.pop() as string;
  return [...MODIFIERS.filter((m) => parts.includes(m)), code].join("+");
}

export function shortcutKeys(shortcut: string): string[] {
  return shortcut.split("+").map((p) =>
    p
      .replace(/^Key|^Digit/, "")
      .replace(/^Arrow/, "")
      .replace(/^Meta$/, "Cmd/Win")
  );
}

export function formatShortcut(shortcut: string): string {
  return shortcutKeys(shortcut).join("+");
}
