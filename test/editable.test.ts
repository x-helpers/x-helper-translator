import { beforeEach, describe, expect, it } from "vitest";
import {
  findEditableRoot,
  getEditableText,
  hasNonEmptyText,
  isContentEditableHost,
  isEditableTextarea,
  isTextInput,
} from "../src/content/editable";

describe("editable field detection", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("accepts text-like input types and missing type", () => {
    for (const type of [null, "", "text", "search", "email", "url"]) {
      const input = document.createElement("input");
      if (type !== null) input.setAttribute("type", type);
      document.body.appendChild(input);
      expect(isTextInput(input)).toBe(true);
      expect(findEditableRoot(input)).toBe(input);
    }
  });

  it("rejects non-text, disabled, and readonly inputs", () => {
    const excludedTypes = [
      "password",
      "hidden",
      "number",
      "file",
      "checkbox",
      "radio",
      "date",
      "time",
      "color",
      "range",
      "submit",
      "button",
      "reset",
      "image",
    ];

    for (const type of excludedTypes) {
      const input = document.createElement("input");
      input.setAttribute("type", type);
      document.body.appendChild(input);
      expect(isTextInput(input)).toBe(false);
      expect(findEditableRoot(input)).toBeNull();
    }

    const disabledInput = document.createElement("input");
    disabledInput.disabled = true;
    expect(isTextInput(disabledInput)).toBe(false);

    const readonlyInput = document.createElement("input");
    readonlyInput.readOnly = true;
    expect(isTextInput(readonlyInput)).toBe(false);
  });

  it("handles textarea enabled, disabled, and readonly", () => {
    const ta = document.createElement("textarea");
    document.body.appendChild(ta);
    expect(isEditableTextarea(ta)).toBe(true);
    expect(findEditableRoot(ta)).toBe(ta);

    ta.readOnly = true;
    expect(isEditableTextarea(ta)).toBe(false);
    expect(findEditableRoot(ta)).toBeNull();

    ta.readOnly = false;
    ta.disabled = true;
    expect(isEditableTextarea(ta)).toBe(false);
  });

  it("detects contenteditable and role=textbox and resolves outermost host", () => {
    const outer = document.createElement("div");
    outer.setAttribute("contenteditable", "true");
    const innerP = document.createElement("p");
    const innerSpan = document.createElement("span");
    innerSpan.textContent = "Hello rich editor";
    innerP.appendChild(innerSpan);
    outer.appendChild(innerP);
    document.body.appendChild(outer);

    expect(isContentEditableHost(outer)).toBe(true);
    expect(findEditableRoot(innerSpan)).toBe(outer);
    expect(getEditableText(outer)).toBe("Hello rich editor");
    expect(hasNonEmptyText(outer)).toBe(true);

    const roleBox = document.createElement("div");
    roleBox.setAttribute("role", "textbox");
    document.body.appendChild(roleBox);
    expect(findEditableRoot(roleBox)).toBe(roleBox);

    const disabledRoleBox = document.createElement("div");
    disabledRoleBox.setAttribute("role", "textbox");
    disabledRoleBox.setAttribute("aria-disabled", "true");
    expect(findEditableRoot(disabledRoleBox)).toBeNull();

    const ceFalse = document.createElement("div");
    ceFalse.setAttribute("contenteditable", "false");
    expect(findEditableRoot(ceFalse)).toBeNull();
  });

  it("treats whitespace-only fields as empty", () => {
    const input = document.createElement("input");
    input.value = "   \n\t  ";
    expect(hasNonEmptyText(input)).toBe(false);

    input.value = " سلام ";
    expect(hasNonEmptyText(input)).toBe(true);
  });
});
