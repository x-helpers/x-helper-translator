import { FloatingTranslateUI } from "../content/floating-ui";
import {
  DEFAULT_SETTINGS,
  type ExtensionSettings,
  type IconPlacement,
  type IconStyle,
  type IconX,
  type IconY,
} from "../shared/settings";
import { byId, radios } from "./dom";
import { store } from "./store";

const X_VALUES = ["left", "center", "right"] as const;
const Y_VALUES = ["top", "middle", "bottom"] as const;

export function initAppearance(): { showPreview(visible: boolean): void } {
  const picker = byId("positionPicker");
  const follow = byId<HTMLInputElement>("followDirection");
  const dotColor = byId<HTMLInputElement>("dotColor");
  const dotBorder = byId<HTMLInputElement>("dotBorderColor");
  const demoDot = byId("demoDot");
  const previewField = byId<HTMLTextAreaElement>("previewField");
  const noop = () => undefined;
  const preview = new FloatingTranslateUI({
    onTranslateClick: noop,
    onUndoClick: noop,
  });

  for (const y of Y_VALUES) {
    for (const x of X_VALUES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "position-cell";
      btn.dataset.x = x;
      btn.dataset.y = y;
      btn.setAttribute("aria-label", `${y} ${x}`);
      btn.addEventListener("click", () => {
        void store.update({ iconX: x as IconX, iconY: y as IconY });
      });
      picker.appendChild(btn);
    }
  }

  for (const input of radios("iconStyle")) {
    input.addEventListener("change", () => {
      void store.update({ iconStyle: input.value as IconStyle });
    });
  }
  for (const input of radios("iconPlacement")) {
    input.addEventListener("change", () => {
      void store.update({ iconPlacement: input.value as IconPlacement });
    });
  }
  follow.addEventListener("change", () => {
    void store.update({ iconX: follow.checked ? "auto" : "right" });
  });
  dotColor.addEventListener("change", () => {
    void store.update({ dotColor: dotColor.value });
  });
  dotBorder.addEventListener("change", () => {
    void store.update({ dotBorderColor: dotBorder.value });
  });
  byId("resetColors").addEventListener("click", () => {
    void store.update({
      dotColor: DEFAULT_SETTINGS.dotColor,
      dotBorderColor: DEFAULT_SETTINGS.dotBorderColor,
    });
  });

  store.subscribe((s: ExtensionSettings) => {
    for (const input of radios("iconStyle")) {
      input.checked = input.value === s.iconStyle;
    }
    for (const input of radios("iconPlacement")) {
      input.checked = input.value === s.iconPlacement;
    }
    byId("dotColors").hidden = s.iconStyle !== "dot";
    dotColor.value = s.dotColor;
    dotBorder.value = s.dotBorderColor;
    demoDot.style.background = s.dotColor;
    demoDot.style.borderColor = s.dotBorderColor;
    follow.checked = s.iconX === "auto";

    picker.dataset.placement = s.iconPlacement;
    const shownX = s.iconX === "auto" ? "right" : s.iconX;
    for (const cell of picker.querySelectorAll<HTMLButtonElement>("button")) {
      const { x, y } = cell.dataset;
      cell.setAttribute(
        "aria-pressed",
        String(x === shownX && y === s.iconY)
      );
      cell.disabled =
        s.iconPlacement === "outside" && x === "center" && y === "middle";
    }
    const side =
      s.iconX === "auto" ? "the end of the text line" : `the ${s.iconX}`;
    byId("positionSummary").textContent =
      `Now: ${s.iconPlacement} the field, ${s.iconY}, at ${side}.`;
    preview.configure(s, s.enableShortcut ? s.shortcut : null);
  });

  return {
    showPreview(visible) {
      if (visible) preview.showFor(previewField);
      else preview.hide();
    },
  };
}
