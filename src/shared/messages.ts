export interface TranslateRequestMessage {
  type: "TRANSLATE_TEXT";
  text: string;
  sourceLang?: string;
  targetLang?: string;
}

export type TranslateResponse =
  | {
      ok: true;
      translatedText: string;
      detectedSourceLang?: string;
    }
  | {
      ok: false;
      error: string;
    };

export interface TriggerTranslateCommandMessage {
  type: "TRIGGER_TRANSLATE_FOCUSED";
}

export type ExtensionMessage =
  | TranslateRequestMessage
  | TriggerTranslateCommandMessage;

export function isTranslateRequestMessage(
  msg: unknown
): msg is TranslateRequestMessage {
  return (
    typeof msg === "object" &&
    msg !== null &&
    (msg as { type?: unknown }).type === "TRANSLATE_TEXT" &&
    typeof (msg as { text?: unknown }).text === "string"
  );
}

export function isTriggerTranslateCommandMessage(
  msg: unknown
): msg is TriggerTranslateCommandMessage {
  return (
    typeof msg === "object" &&
    msg !== null &&
    (msg as { type?: unknown }).type === "TRIGGER_TRANSLATE_FOCUSED"
  );
}
