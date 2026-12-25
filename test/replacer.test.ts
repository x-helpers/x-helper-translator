import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  UndoHistory,
  applyTranslationWithUndo,
  replaceContentEditable,
  replaceInputOrTextarea,
  undoTranslation,
} from "../src/content/replacer";

describe("framework-safe text replacement & undo", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("updates input via native prototype setter and dispatches bubbling input & change events", () => {
    const input = document.createElement("input");
    input.value = "سلام دنیا";
    document.body.appendChild(input);

    const events: string[] = [];
    document.body.addEventListener("input", () => events.push("input"));
    document.body.addEventListener("change", () => events.push("change"));

    replaceInputOrTextarea(input, "Hello world");

    expect(input.value).toBe("Hello world");
    expect(events).toEqual(["input", "change"]);
    expect(input.selectionStart).toBe("Hello world".length);
    expect(input.selectionEnd).toBe("Hello world".length);
  });

  it("updates textarea and supports one-click undo", () => {
    const ta = document.createElement("textarea");
    ta.value = "متن اصلی";
    document.body.appendChild(ta);

    const history = new UndoHistory();
    applyTranslationWithUndo(ta, "Original text", history);

    expect(ta.value).toBe("Original text");
    expect(history.canUndo(ta)).toBe(true);

    const undone = undoTranslation(ta, history);
    expect(undone).toBe(true);
    expect(ta.value).toBe("متن اصلی");
    expect(history.canUndo(ta)).toBe(false);
  });

  it("replaces contenteditable text via fallback beforeinput/input events when execCommand is unavailable", () => {
    const div = document.createElement("div");
    div.setAttribute("contenteditable", "true");
    div.textContent = "Bonjour";
    document.body.appendChild(div);

    const events: string[] = [];
    div.addEventListener("beforeinput", () => events.push("beforeinput"));
    div.addEventListener("input", () => events.push("input"));

    replaceContentEditable(div, "Hello");

    expect(div.textContent).toBe("Hello");
    expect(events).toEqual(["beforeinput", "input"]);
  });

  it("uses document.execCommand('insertText') when available and succeeds", () => {
    const div = document.createElement("div");
    div.setAttribute("contenteditable", "true");
    div.textContent = "Hola";
    document.body.appendChild(div);

    const execMock = vi.fn((cmd: string, _ui: boolean, val?: string) => {
      if (cmd === "insertText" && typeof val === "string") {
        div.textContent = val;
        return true;
      }
      return false;
    });
    document.execCommand = execMock;

    replaceContentEditable(div, "Hello");

    expect(execMock).toHaveBeenCalledWith("insertText", false, "Hello");
    expect(div.textContent).toBe("Hello");
  });
});
