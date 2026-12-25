import {
  getActiveTabHostname,
  openOptionsPage,
} from "../shared/browser-api";
import { SOURCE_LANGUAGES, TARGET_LANGUAGES } from "../shared/languages";
import {
  isSiteDisabled,
  loadSettings,
  saveSettings,
  setSiteDisabled,
  type ExtensionSettings,
  type ProviderId,
} from "../shared/settings";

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
const openaiFields = byId<HTMLElement>("openaiFields");
const libreFields = byId<HTMLElement>("libreFields");
const openaiBaseUrlInput = byId<HTMLInputElement>("openaiBaseUrl");
const openaiApiKeyInput = byId<HTMLInputElement>("openaiApiKey");
const openaiModelInput = byId<HTMLInputElement>("openaiModel");
const libreUrlInput = byId<HTMLInputElement>("libreTranslateUrl");
const libreKeyInput = byId<HTMLInputElement>("libreTranslateApiKey");
const saveStatus = byId<HTMLElement>("saveStatus");
const openOptionsBtn = byId<HTMLButtonElement>("openOptionsBtn");

let currentHostname: string | null = null;
let statusTimer: number | null = null;

function populateLanguages(): void {
  sourceLangSelect.innerHTML = "";
  for (const lang of SOURCE_LANGUAGES) {
    const opt = document.createElement("option");
    opt.value = lang.code;
    opt.textContent =
      lang.code === "auto"
        ? lang.name
        : `${lang.name} (${lang.nativeName})`;
    sourceLangSelect.appendChild(opt);
  }

  targetLangSelect.innerHTML = "";
  for (const lang of TARGET_LANGUAGES) {
    const opt = document.createElement("option");
    opt.value = lang.code;
    opt.textContent = `${lang.name} (${lang.nativeName})`;
    targetLangSelect.appendChild(opt);
  }
}

function updateProviderVisibility(provider: ProviderId): void {
  openaiFields.hidden = provider !== "openai";
  libreFields.hidden = provider !== "libretranslate";
}

function flashSaved(): void {
  saveStatus.textContent = "Saved";
  if (statusTimer !== null) window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    saveStatus.textContent = "";
  }, 1400);
}

function applySettingsToForm(settings: ExtensionSettings): void {
  enabledToggle.checked = settings.enabled;
  sourceLangSelect.value = settings.sourceLang;
  targetLangSelect.value = settings.targetLang;
  providerSelect.value = settings.provider;
  openaiBaseUrlInput.value = settings.openaiBaseUrl;
  openaiApiKeyInput.value = settings.openaiApiKey;
  openaiModelInput.value = settings.openaiModel;
  libreUrlInput.value = settings.libreTranslateUrl;
  libreKeyInput.value = settings.libreTranslateApiKey;
  updateProviderVisibility(settings.provider);

  if (currentHostname) {
    disableSiteToggle.checked = isSiteDisabled(settings, currentHostname);
  }
}

async function persistForm(): Promise<void> {
  await saveSettings({
    enabled: enabledToggle.checked,
    sourceLang: sourceLangSelect.value,
    targetLang: targetLangSelect.value,
    provider: providerSelect.value as ProviderId,
    openaiBaseUrl: openaiBaseUrlInput.value.trim(),
    openaiApiKey: openaiApiKeyInput.value.trim(),
    openaiModel: openaiModelInput.value.trim(),
    libreTranslateUrl: libreUrlInput.value.trim(),
    libreTranslateApiKey: libreKeyInput.value.trim(),
  });
  flashSaved();
}

async function init(): Promise<void> {
  populateLanguages();

  const [settings, hostname] = await Promise.all([
    loadSettings(),
    getActiveTabHostname(),
  ]);

  currentHostname = hostname;
  if (hostname) {
    siteHostEl.textContent = hostname;
    siteBar.hidden = false;
  }

  applySettingsToForm(settings);

  enabledToggle.addEventListener("change", () => void persistForm());
  sourceLangSelect.addEventListener("change", () => void persistForm());
  targetLangSelect.addEventListener("change", () => void persistForm());
  providerSelect.addEventListener("change", () => {
    updateProviderVisibility(providerSelect.value as ProviderId);
    void persistForm();
  });

  const textInputs = [
    openaiBaseUrlInput,
    openaiApiKeyInput,
    openaiModelInput,
    libreUrlInput,
    libreKeyInput,
  ];
  for (const input of textInputs) {
    input.addEventListener("change", () => void persistForm());
  }

  disableSiteToggle.addEventListener("change", () => {
    if (!currentHostname) return;
    void setSiteDisabled(currentHostname, disableSiteToggle.checked).then(
      () => flashSaved()
    );
  });

  openOptionsBtn.addEventListener("click", () => {
    void openOptionsPage();
  });
}

void init();
