import { runtimeSendMessage } from "../shared/browser-api";
import type {
  TranslateRequestMessage,
  TranslateResponse,
} from "../shared/messages";
import {
  PROVIDERS,
  getProvider,
  type ProviderConfig,
  type ProviderId,
} from "../shared/providers";
import { isHttpUrl, resolveProviderConfig } from "../shared/settings";
import { listModels } from "../shared/translators";
import { byId, errorText, radios, setMessage } from "./dom";
import { store } from "./store";

export function initProvider(): void {
  const baseUrl = byId<HTMLInputElement>("providerBaseUrl");
  const apiKey = byId<HTMLInputElement>("providerApiKey");
  const region = byId<HTMLInputElement>("providerRegion");
  const model = byId<HTMLInputElement>("providerModel");
  const modelList = byId<HTMLDataListElement>("modelList");
  const loadModels = byId<HTMLButtonElement>("loadModels");
  const message = byId("providerMessage");
  const testBtn = byId<HTMLButtonElement>("testBtn");
  const testInput = byId<HTMLInputElement>("testInput");
  const testOutput = byId("testOutput");
  let shown: ProviderId | null = null;

  for (const info of PROVIDERS) {
    const label = document.createElement("label");
    label.className = "provider-choice";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "provider";
    input.value = info.id;
    input.addEventListener("change", () => {
      void store.update({ provider: info.id });
    });
    const name = document.createElement("span");
    name.className = "provider-name";
    name.textContent = info.name;
    const tag = document.createElement("span");
    tag.className = "provider-tag";
    tag.textContent =
      info.key === "none"
        ? "Free"
        : info.key === "optional"
          ? "Key optional"
          : "Needs a key";
    label.append(input, name, tag);
    byId(info.kind === "ai" ? "aiProviders" : "onlineProviders").append(label);
  }

  // The provider is captured now, so a late save can't land on another one.
  const saveConfig = (change: Partial<ProviderConfig>) => {
    const id = store.settings.provider;
    return store.update((s) => ({
      providerConfig: {
        ...s.providerConfig,
        [id]: {
          model: "",
          baseUrl: "",
          region: "",
          ...s.providerConfig[id],
          ...change,
        },
      },
    }));
  };
  const saveKey = () => {
    const id = store.settings.provider;
    const value = apiKey.value.trim();
    return store.update((s) => ({ apiKeys: { ...s.apiKeys, [id]: value } }));
  };

  baseUrl.addEventListener("change", () => {
    const value = baseUrl.value.trim();
    if (value && !isHttpUrl(value)) {
      setMessage(message, "Enter a full address that starts with https://", "error");
      return;
    }
    setMessage(message, "");
    void saveConfig({ baseUrl: value });
  });
  apiKey.addEventListener("change", () => void saveKey());
  region.addEventListener("change", () => {
    void saveConfig({ region: region.value.trim() });
  });
  model.addEventListener("change", () => {
    void saveConfig({ model: model.value.trim() });
  });

  const fillModels = (models: readonly string[]) => {
    modelList.replaceChildren(
      ...models.map((id) => {
        const option = document.createElement("option");
        option.value = id;
        return option;
      })
    );
  };

  loadModels.addEventListener("click", () => {
    void (async () => {
      const id = store.settings.provider;
      loadModels.disabled = true;
      setMessage(message, "Loading models…", "busy");
      try {
        await saveKey();
        const models = await listModels(store.settings);
        if (store.settings.provider !== id) return;
        fillModels(models);
        setMessage(
          message,
          models.length
            ? `${models.length} models found. Clear the model box to see the list.`
            : "This provider returned no models. Type the model name."
        );
      } catch (err) {
        if (store.settings.provider === id) {
          setMessage(message, errorText(err), "error");
        }
      } finally {
        loadModels.disabled = false;
      }
    })();
  });

  byId<HTMLFormElement>("testForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = testInput.value.trim();
    if (!text) return;
    void (async () => {
      testBtn.disabled = true;
      setMessage(testOutput, "Translating…", "busy");
      try {
        const request: TranslateRequestMessage = {
          type: "TRANSLATE_TEXT",
          text,
        };
        const response = await runtimeSendMessage<TranslateResponse>(request);
        if (!response?.ok) {
          throw new Error(response?.error || "Translation failed.");
        }
        setMessage(testOutput, response.translatedText);
      } catch (err) {
        setMessage(testOutput, errorText(err), "error");
      } finally {
        testBtn.disabled = false;
      }
    })();
  });

  store.subscribe((s) => {
    const info = getProvider(s.provider);
    const config = resolveProviderConfig(s, s.provider);
    for (const input of radios("provider")) {
      input.checked = input.value === s.provider;
    }
    byId("providerName").textContent = info.name;
    byId("providerNote").textContent = info.note;
    byId("baseUrlField").hidden = !info.baseUrlEditable;
    byId("apiKeyField").hidden = info.key === "none";
    byId("keyPrivacy").hidden = info.key === "none";
    byId("apiKeyLabel").textContent =
      info.key === "optional" ? "API key (optional)" : "API key";
    byId("regionField").hidden = !info.regionEditable;
    byId("modelField").hidden = info.kind !== "ai";
    const link = byId<HTMLAnchorElement>("providerKeyLink");
    link.hidden = !info.keyUrl;
    if (info.keyUrl) link.href = info.keyUrl;

    baseUrl.value = config.baseUrl;
    apiKey.value = s.apiKeys[s.provider] ?? "";
    region.value = config.region;
    model.value = config.model;
    if (shown !== s.provider) {
      shown = s.provider;
      fillModels(info.models);
      setMessage(message, "");
      setMessage(testOutput, "");
    }
  });
}
