import { runtimeSendMessage } from "../shared/browser-api";
import { SOURCE_LANGUAGES, TARGET_LANGUAGES } from "../shared/languages";
import type {
  TranslateRequestMessage,
  TranslateResponse,
} from "../shared/messages";
import {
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
const shortcutToggle = byId<HTMLInputElement>("shortcutToggle");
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
const saveBtn = byId<HTMLButtonElement>("saveBtn");
const saveStatus = byId<HTMLElement>("saveStatus");
const testInput = byId<HTMLInputElement>("testInput");
const testBtn = byId<HTMLButtonElement>("testBtn");
const testOutput = byId<HTMLElement>("testOutput");
const addSiteInput = byId<HTMLInputElement>("addSiteInput");
const addSiteBtn = byId<HTMLButtonElement>("addSiteBtn");
const disabledSitesList = byId<HTMLUListElement>("disabledSitesList");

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

function showSaved(msg = "Settings saved"): void {
  saveStatus.textContent = msg;
  if (statusTimer !== null) window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    saveStatus.textContent = "";
  }, 1800);
}

function renderDisabledSites(sites: string[]): void {
  disabledSitesList.innerHTML = "";
  if (sites.length === 0) {
    const li = document.createElement("li");
    li.className = "site-empty";
    li.textContent = "No disabled sites.";
    disabledSitesList.appendChild(li);
    return;
  }

  for (const host of sites) {
    const li = document.createElement("li");
    li.className = "site-item";
    const span = document.createElement("span");
    span.textContent = host;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "remove-btn";
    btn.textContent = "Remove";
    btn.addEventListener("click", () => {
      void setSiteDisabled(host, false).then((updated) => {
        renderDisabledSites(updated.disabledSites);
        showSaved();
      });
    });
    li.append(span, btn);
    disabledSitesList.appendChild(li);
  }
}

function applySettings(settings: ExtensionSettings): void {
  enabledToggle.checked = settings.enabled;
  shortcutToggle.checked = settings.enableShortcut;
  sourceLangSelect.value = settings.sourceLang;
  targetLangSelect.value = settings.targetLang;
  providerSelect.value = settings.provider;
  openaiBaseUrlInput.value = settings.openaiBaseUrl;
  openaiApiKeyInput.value = settings.openaiApiKey;
  openaiModelInput.value = settings.openaiModel;
  libreUrlInput.value = settings.libreTranslateUrl;
  libreKeyInput.value = settings.libreTranslateApiKey;
  updateProviderVisibility(settings.provider);
  renderDisabledSites(settings.disabledSites);
}

async function persist(): Promise<ExtensionSettings> {
  const updated = await saveSettings({
    enabled: enabledToggle.checked,
    enableShortcut: shortcutToggle.checked,
    sourceLang: sourceLangSelect.value,
    targetLang: targetLangSelect.value,
    provider: providerSelect.value as ProviderId,
    openaiBaseUrl: openaiBaseUrlInput.value.trim(),
    openaiApiKey: openaiApiKeyInput.value.trim(),
    openaiModel: openaiModelInput.value.trim(),
    libreTranslateUrl: libreUrlInput.value.trim(),
    libreTranslateApiKey: libreKeyInput.value.trim(),
  });
  showSaved();
  return updated;
}

async function runTestTranslation(): Promise<void> {
  await persist();
  const text = testInput.value.trim();
  if (!text) return;

  testBtn.disabled = true;
  testOutput.classList.remove("error");
  testOutput.textContent = "Translating...";

  try {
    const req: TranslateRequestMessage = { type: "TRANSLATE_TEXT", text };
    const res = await runtimeSendMessage<TranslateResponse>(req);
    if (!res || !res.ok) {
      throw new Error(res?.error || "Translation failed.");
    }
    testOutput.textContent = res.translatedText;
  } catch (err) {
    testOutput.classList.add("error");
    testOutput.textContent =
      err instanceof Error ? err.message : "Translation failed.";
  } finally {
    testBtn.disabled = false;
  }
}

async function init(): Promise<void> {
  populateLanguages();
  const settings = await loadSettings();
  applySettings(settings);

  providerSelect.addEventListener("change", () => {
    updateProviderVisibility(providerSelect.value as ProviderId);
  });

  saveBtn.addEventListener("click", () => void persist());
  enabledToggle.addEventListener("change", () => void persist());
  shortcutToggle.addEventListener("change", () => void persist());
  sourceLangSelect.addEventListener("change", () => void persist());
  targetLangSelect.addEventListener("change", () => void persist());

  testBtn.addEventListener("click", () => void runTestTranslation());

  addSiteBtn.addEventListener("click", () => {
    const raw = addSiteInput.value.trim().toLowerCase();
    if (!raw) return;
    let host = raw;
    try {
      if (raw.includes("://")) {
        host = new URL(raw).hostname.toLowerCase();
      }
    } catch {
      // keep raw hostname
    }
    void setSiteDisabled(host, true).then((updated) => {
      addSiteInput.value = "";
      renderDisabledSites(updated.disabledSites);
      showSaved();
    });
  });
}

void init();
