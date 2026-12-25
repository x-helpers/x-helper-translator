import {
  getActiveTabHostname,
  openOptionsPage,
} from "../shared/browser-api";
import { fillLanguageSelects } from "../shared/language-select";
import { PROVIDERS, getProvider } from "../shared/providers";
import {
  isSiteDisabled,
  loadSettings,
  saveSettings,
  setSiteDisabled,
  type ExtensionSettings,
  type ProviderId,
} from "../shared/settings";
import { formatShortcut } from "../shared/shortcut";

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

const enabledToggle = byId<HTMLInputElement>("enabledToggle");
const siteBar = byId<HTMLElement>("siteBar");
const siteHostEl = byId<HTMLElement>("siteHost");
const disableSiteToggle = byId<HTMLInputElement>("disableSiteToggle");
const sourceLangSelect = byId<HTMLSelectElement>("sourceLang");
const targetLangSelect = byId<HTMLSelectElement>("targetLang");
const providerSelect = byId<HTMLSelectElement>("provider");
const saveStatus = byId<HTMLElement>("saveStatus");

let currentHostname: string | null = null;
let statusTimer: number | null = null;

function flash(text: string): void {
  saveStatus.textContent = text;
  if (statusTimer !== null) window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    saveStatus.textContent = "";
  }, 1400);
}

function render(settings: ExtensionSettings): void {
  enabledToggle.checked = settings.enabled;
  sourceLangSelect.value = settings.sourceLang;
  targetLangSelect.value = settings.targetLang;
  providerSelect.value = settings.provider;
  if (currentHostname) {
    disableSiteToggle.checked = isSiteDisabled(settings, currentHostname);
  }

  const info = getProvider(settings.provider);
  byId("keyNotice").hidden =
    info.key !== "required" || Boolean(settings.apiKeys[settings.provider]);
  byId("keyNoticeText").textContent = `${info.name} needs your API key.`;
  byId("shortcutHint").textContent = settings.enableShortcut
    ? formatShortcut(settings.shortcut)
    : "";
}

function save(change: Partial<ExtensionSettings>): void {
  saveSettings(change).then(
    (next) => {
      render(next);
      flash("Saved");
    },
    () => flash("Not saved")
  );
}

function fillProviders(): void {
  for (const [kind, label] of [
    ["online", "Online translators"],
    ["ai", "AI models"],
  ] as const) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const info of PROVIDERS.filter((p) => p.kind === kind)) {
      const option = document.createElement("option");
      option.value = info.id;
      option.textContent = info.name;
      group.append(option);
    }
    providerSelect.append(group);
  }
}

async function init(): Promise<void> {
  fillLanguageSelects(sourceLangSelect, targetLangSelect);
  fillProviders();

  const [settings, hostname] = await Promise.all([
    loadSettings(),
    getActiveTabHostname(),
  ]);
  currentHostname = hostname;
  if (hostname) {
    siteHostEl.textContent = hostname;
    siteBar.hidden = false;
  }
  render(settings);

  enabledToggle.addEventListener("change", () =>
    save({ enabled: enabledToggle.checked })
  );
  sourceLangSelect.addEventListener("change", () =>
    save({ sourceLang: sourceLangSelect.value })
  );
  targetLangSelect.addEventListener("change", () =>
    save({ targetLang: targetLangSelect.value })
  );
  providerSelect.addEventListener("change", () =>
    save({ provider: providerSelect.value as ProviderId })
  );
  disableSiteToggle.addEventListener("change", () => {
    if (!currentHostname) return;
    void setSiteDisabled(currentHostname, disableSiteToggle.checked).then(() =>
      flash("Saved")
    );
  });
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-section]"
  )) {
    button.addEventListener("click", () => {
      void openOptionsPage(button.dataset.section).then(() => window.close());
    });
  }
}

void init();
