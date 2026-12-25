import { getLanguageName } from "./languages";
import type { ExtensionSettings } from "./settings";

export interface TranslationResult {
  translatedText: string;
  detectedSourceLang?: string;
}

export type FetchLike = typeof fetch;

export function buildGoogleTranslateUrl(
  text: string,
  sourceLang: string,
  targetLang: string
): string {
  const params = new URLSearchParams({
    client: "gtx",
    sl: sourceLang || "auto",
    tl: targetLang || "en",
    dt: "t",
    q: text,
  });
  return `https://translate.googleapis.com/translate_a/single?${params.toString()}`;
}

export function parseGoogleTranslateResponse(data: unknown): TranslationResult {
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error("Unexpected response format from Google Translate.");
  }

  const segments = data[0] as unknown[];
  const parts: string[] = [];
  for (const seg of segments) {
    if (Array.isArray(seg) && typeof seg[0] === "string") {
      parts.push(seg[0]);
    }
  }

  const translatedText = parts.join("");
  if (!translatedText) {
    throw new Error("Google Translate returned an empty translation.");
  }

  const detectedSourceLang =
    typeof data[2] === "string" ? data[2] : undefined;

  return { translatedText, detectedSourceLang };
}

export async function translateWithGoogle(
  text: string,
  sourceLang: string,
  targetLang: string,
  fetchFn: FetchLike = fetch
): Promise<TranslationResult> {
  const url = buildGoogleTranslateUrl(text, sourceLang, targetLang);
  const response = await fetchFn(url, { method: "GET" });
  if (!response.ok) {
    throw new Error(
      `Google Translate request failed (HTTP ${response.status}).`
    );
  }
  const data: unknown = await response.json();
  return parseGoogleTranslateResponse(data);
}

export function buildOpenAIRequest(
  text: string,
  sourceLang: string,
  targetLang: string,
  settings: Pick<
    ExtensionSettings,
    "openaiBaseUrl" | "openaiApiKey" | "openaiModel"
  >
): { url: string; init: RequestInit } {
  const apiKey = settings.openaiApiKey.trim();
  if (!apiKey) {
    throw new Error(
      "OpenAI-compatible API key is missing. Set it in x-live-translator settings."
    );
  }

  const baseUrl = settings.openaiBaseUrl.trim().replace(/\/+$/, "");
  if (!baseUrl) {
    throw new Error("OpenAI-compatible Base URL is missing.");
  }

  const url = baseUrl.endsWith("/chat/completions")
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  const targetName = getLanguageName(targetLang);
  const sourceClause =
    sourceLang && sourceLang !== "auto"
      ? `from ${getLanguageName(sourceLang)} `
      : "";

  const systemPrompt =
    `You are a precise translator. Translate the user's text ${sourceClause}into ${targetName} (${targetLang}). ` +
    "Preserve formatting, line breaks, and tone. Return ONLY the translated text without quotes, explanations, or commentary.";

  const body = {
    model: settings.openaiModel.trim() || "gpt-4o-mini",
    temperature: 0.2,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: text },
    ],
  };

  return {
    url,
    init: {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    },
  };
}

export function parseOpenAIResponse(data: unknown): TranslationResult {
  if (typeof data !== "object" || data === null) {
    throw new Error("Unexpected response format from OpenAI-compatible API.");
  }

  const choices = (data as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new Error("OpenAI-compatible API returned no choices.");
  }

  const first = choices[0] as {
    message?: { content?: unknown };
  };
  const content = first?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("OpenAI-compatible API returned empty content.");
  }

  return { translatedText: content.trim() };
}

export async function translateWithOpenAI(
  text: string,
  sourceLang: string,
  targetLang: string,
  settings: Pick<
    ExtensionSettings,
    "openaiBaseUrl" | "openaiApiKey" | "openaiModel"
  >,
  fetchFn: FetchLike = fetch
): Promise<TranslationResult> {
  const { url, init } = buildOpenAIRequest(
    text,
    sourceLang,
    targetLang,
    settings
  );
  const response = await fetchFn(url, init);
  if (!response.ok) {
    let detail = "";
    try {
      const errBody = (await response.json()) as {
        error?: { message?: string };
      };
      if (errBody?.error?.message) {
        detail = `: ${errBody.error.message}`;
      }
    } catch {
      // ignore body parse failure
    }
    throw new Error(
      `OpenAI-compatible request failed (HTTP ${response.status})${detail}`
    );
  }
  const data: unknown = await response.json();
  return parseOpenAIResponse(data);
}

export function buildLibreTranslateRequest(
  text: string,
  sourceLang: string,
  targetLang: string,
  settings: Pick<
    ExtensionSettings,
    "libreTranslateUrl" | "libreTranslateApiKey"
  >
): { url: string; init: RequestInit } {
  const url = settings.libreTranslateUrl.trim();
  if (!url) {
    throw new Error("LibreTranslate URL is missing.");
  }

  // LibreTranslate expects "zh" rather than "zh-CN" on most instances
  const normalizeCode = (code: string) =>
    code === "zh-CN" ? "zh" : code || "auto";

  const payload: Record<string, string> = {
    q: text,
    source: normalizeCode(sourceLang),
    target: normalizeCode(targetLang),
    format: "text",
  };
  if (settings.libreTranslateApiKey.trim()) {
    payload.api_key = settings.libreTranslateApiKey.trim();
  }

  return {
    url,
    init: {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  };
}

export function parseLibreTranslateResponse(data: unknown): TranslationResult {
  if (typeof data !== "object" || data === null) {
    throw new Error("Unexpected response format from LibreTranslate.");
  }

  const record = data as {
    translatedText?: unknown;
    error?: unknown;
    detectedLanguage?: { language?: unknown };
  };

  if (typeof record.error === "string" && record.error) {
    throw new Error(`LibreTranslate error: ${record.error}`);
  }

  if (
    typeof record.translatedText !== "string" ||
    !record.translatedText.trim()
  ) {
    throw new Error("LibreTranslate returned an empty translation.");
  }

  const detectedSourceLang =
    typeof record.detectedLanguage?.language === "string"
      ? record.detectedLanguage.language
      : undefined;

  return {
    translatedText: record.translatedText,
    detectedSourceLang,
  };
}

export async function translateWithLibreTranslate(
  text: string,
  sourceLang: string,
  targetLang: string,
  settings: Pick<
    ExtensionSettings,
    "libreTranslateUrl" | "libreTranslateApiKey"
  >,
  fetchFn: FetchLike = fetch
): Promise<TranslationResult> {
  const { url, init } = buildLibreTranslateRequest(
    text,
    sourceLang,
    targetLang,
    settings
  );
  const response = await fetchFn(url, init);
  if (!response.ok) {
    let detail = "";
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) {
        detail = `: ${errBody.error}`;
      }
    } catch {
      // ignore body parse failure
    }
    throw new Error(
      `LibreTranslate request failed (HTTP ${response.status})${detail}`
    );
  }
  const data: unknown = await response.json();
  return parseLibreTranslateResponse(data);
}

export async function translateText(
  text: string,
  settings: ExtensionSettings,
  overrides?: { sourceLang?: string; targetLang?: string },
  fetchFn: FetchLike = fetch
): Promise<TranslationResult> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Nothing to translate.");
  }

  const sourceLang = overrides?.sourceLang ?? settings.sourceLang ?? "auto";
  const targetLang = overrides?.targetLang ?? settings.targetLang ?? "en";

  switch (settings.provider) {
    case "google":
      return translateWithGoogle(text, sourceLang, targetLang, fetchFn);
    case "openai":
      return translateWithOpenAI(
        text,
        sourceLang,
        targetLang,
        settings,
        fetchFn
      );
    case "libretranslate":
      return translateWithLibreTranslate(
        text,
        sourceLang,
        targetLang,
        settings,
        fetchFn
      );
    default:
      throw new Error(`Unsupported translation provider: ${String(settings.provider)}`);
  }
}
