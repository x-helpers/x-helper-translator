import {
  DEFAULT_SHORTCUT,
  isModifierOnly,
  shortcutFromEvent,
  shortcutKeys,
  shortcutProblem,
} from "../shared/shortcut";
import { byId, setMessage } from "./dom";
import { store } from "./store";

export function initShortcut(): { stopRecording(): void } {
  const toggle = byId<HTMLInputElement>("shortcutToggle");
  const keys = byId("shortcutKeys");
  const record = byId<HTMLButtonElement>("recordShortcut");
  const message = byId("shortcutMessage");
  let recording = false;

  const draw = () => {
    keys.replaceChildren(
      ...shortcutKeys(store.settings.shortcut).map((key) => {
        const el = document.createElement("kbd");
        el.textContent = key;
        return el;
      })
    );
  };

  const setRecording = (on: boolean) => {
    recording = on;
    record.textContent = on ? "Cancel" : "Change shortcut";
    keys.classList.toggle("recording", on);
    if (on) keys.textContent = "Press the new shortcut…";
    else draw();
  };

  toggle.addEventListener("change", () => {
    void store.update({ enableShortcut: toggle.checked });
  });
  record.addEventListener("click", () => {
    setMessage(message, "");
    setRecording(!recording);
  });
  byId("resetShortcut").addEventListener("click", () => {
    setRecording(false);
    setMessage(message, "");
    void store.update({ shortcut: DEFAULT_SHORTCUT });
  });

  window.addEventListener(
    "keydown",
    (e) => {
      if (!recording) return;
      if (e.code === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        setRecording(false);
        return;
      }
      if (e.repeat || isModifierOnly(e)) return;
      const shortcut = shortcutFromEvent(e);
      const problem = shortcutProblem(shortcut);
      if (problem) {
        setMessage(message, problem, "error");
        return;
      }
      setMessage(message, "");
      void store.update({ shortcut }).then(() => setRecording(false));
    },
    true
  );

  store.subscribe((s) => {
    toggle.checked = s.enableShortcut;
    if (!recording) draw();
  });

  return {
    stopRecording() {
      if (recording) setRecording(false);
    },
  };
}
