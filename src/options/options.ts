import {
  addStorageChangedListener,
  getExtensionVersion,
} from "../shared/browser-api";
import { REQUESTS_URL } from "../shared/donate";
import { fillLanguageSelects } from "../shared/language-select";
import {
  API_KEYS_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from "../shared/settings";
import { initAppearance } from "./appearance";
import { initBackup } from "./backup";
import { byId } from "./dom";
import { initDonate } from "./donate";
import { initProvider } from "./provider";
import { initShortcut } from "./shortcut";
import { store } from "./store";

function initGeneral(): void {
  const enabled = byId<HTMLInputElement>("enabledToggle");
  const siteInput = byId<HTMLInputElement>("addSiteInput");
  const siteList = byId("disabledSitesList");

  enabled.addEventListener("change", () => {
    void store.update({ enabled: enabled.checked });
  });
  byId<HTMLFormElement>("addSiteForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = siteInput.value.trim().toLowerCase();
    if (!raw) return;
    let host = raw;
    try {
      host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
    } catch {
      // Keep what the user typed
    }
    siteInput.value = "";
    void store.update((s) => ({ disabledSites: [...s.disabledSites, host] }));
  });

  store.subscribe((s) => {
    enabled.checked = s.enabled;
    siteList.replaceChildren(
      ...s.disabledSites.map((host) => {
        const item = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = host;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "link-btn danger";
        remove.textContent = "Remove";
        remove.setAttribute("aria-label", `Remove ${host}`);
        remove.addEventListener("click", () => {
          void store.update((current) => ({
            disabledSites: current.disabledSites.filter((h) => h !== host),
          }));
        });
        item.append(name, remove);
        return item;
      })
    );
    if (s.disabledSites.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent = "No sites yet.";
      siteList.append(empty);
    }
  });
}

function initLanguages(): void {
  const source = byId<HTMLSelectElement>("sourceLang");
  const target = byId<HTMLSelectElement>("targetLang");
  fillLanguageSelects(source, target);
  source.addEventListener("change", () => {
    void store.update({ sourceLang: source.value });
  });
  target.addEventListener("change", () => {
    void store.update({ targetLang: target.value });
  });
  store.subscribe((s) => {
    source.value = s.sourceLang;
    target.value = s.targetLang;
  });
}

function initTabs(onChange: (name: string) => void): void {
  const tabs = Array.from(
    byId("tabs").querySelectorAll<HTMLButtonElement>("[role=tab]")
  );
  const nameOf = (tab: HTMLButtonElement) => tab.dataset.tab as string;

  const select = (name: string) => {
    const active = tabs.find((t) => nameOf(t) === name) ?? tabs[0];
    for (const tab of tabs) {
      const on = tab === active;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      byId(`panel-${nameOf(tab)}`).hidden = !on;
    }
    active.scrollIntoView({ block: "nearest", inline: "nearest" });
    onChange(nameOf(active));
  };

  for (const [index, tab] of tabs.entries()) {
    const panel = byId(`panel-${nameOf(tab)}`);
    tab.id = `tab-${nameOf(tab)}`;
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    tab.addEventListener("click", () => {
      history.replaceState(null, "", `#${nameOf(tab)}`);
      select(nameOf(tab));
      window.scrollTo(0, 0);
    });
    tab.addEventListener("keydown", (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
        e.key
      ];
      if (!step) return;
      e.preventDefault();
      const next = tabs[(index + step + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  }
  window.addEventListener("hashchange", () => select(location.hash.slice(1)));
  select(location.hash.slice(1));
}

async function init(): Promise<void> {
  const version = getExtensionVersion();
  byId("version").textContent = version ? `Version ${version}` : "";
  byId<HTMLAnchorElement>("requestLink").href = REQUESTS_URL;

  initGeneral();
  const appearance = initAppearance();
  initLanguages();
  const shortcut = initShortcut();
  initProvider();
  initBackup();
  initDonate();
  await store.reload();
  initTabs((name) => {
    appearance.showPreview(name === "appearance");
    shortcut.stopRecording();
  });

  // Keep this page current when the popup or another window changes settings.
  addStorageChangedListener((changes) => {
    if (
      !document.hasFocus() &&
      (SETTINGS_STORAGE_KEY in changes || API_KEYS_STORAGE_KEY in changes)
    ) {
      void store.reload();
    }
  });
}

void init();
