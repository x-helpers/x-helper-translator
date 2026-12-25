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
