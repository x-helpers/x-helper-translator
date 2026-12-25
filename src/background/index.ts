import {
  addCommandListener,
  addRuntimeMessageListener,
  getActiveTab,
  tabsSendMessage,
} from "../shared/browser-api";
import {
  isTranslateRequestMessage,
  type TranslateResponse,
  type TriggerTranslateCommandMessage,
} from "../shared/messages";
import { loadSettings } from "../shared/settings";
import { translateText } from "../shared/translators";

addRuntimeMessageListener(async (message): Promise<TranslateResponse | undefined> => {
  if (!isTranslateRequestMessage(message)) {
    return undefined;
  }

  try {
    const settings = await loadSettings();
    const result = await translateText(message.text, settings, {
      sourceLang: message.sourceLang,
      targetLang: message.targetLang,
    });
    return {
      ok: true,
      translatedText: result.translatedText,
      detectedSourceLang: result.detectedSourceLang,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Translation failed.",
    };
  }
});

addCommandListener((command) => {
  if (command !== "translate-focused-field") return;
  void (async () => {
    try {
      const tab = await getActiveTab();
      if (typeof tab?.id !== "number") return;
      const msg: TriggerTranslateCommandMessage = {
        type: "TRIGGER_TRANSLATE_FOCUSED",
      };
      await tabsSendMessage(tab.id, msg);
    } catch {
      // Tab may not have a content script (e.g., chrome:// or about: pages)
    }
  })();
});
