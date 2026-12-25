import { addRuntimeMessageListener } from "../shared/browser-api";
import {
  isTranslateRequestMessage,
  type TranslateResponse,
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
