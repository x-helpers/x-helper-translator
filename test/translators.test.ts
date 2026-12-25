import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, type ExtensionSettings } from "../src/shared/settings";
import {
  buildGoogleTranslateUrl,
  buildLibreTranslateRequest,
  buildOpenAIRequest,
  parseGoogleTranslateResponse,
  parseLibreTranslateResponse,
  parseOpenAIResponse,
  translateText,
} from "../src/shared/translators";

describe("Google Translate provider", () => {
  it("builds the expected gtx URL", () => {
    const url = buildGoogleTranslateUrl("سلام دنیا", "auto", "en");
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(
      "https://translate.googleapis.com/translate_a/single"
    );
    expect(parsed.searchParams.get("client")).toBe("gtx");
    expect(parsed.searchParams.get("sl")).toBe("auto");
    expect(parsed.searchParams.get("tl")).toBe("en");
    expect(parsed.searchParams.get("dt")).toBe("t");
    expect(parsed.searchParams.get("q")).toBe("سلام دنیا");
  });

  it("joins multi-segment Google Translate responses and extracts detected language", () => {
    const mockPayload = [
      [
        ["Hello world. ", "سلام دنیا. ", null, null, 10],
        ["How are you?", "حالت چطوره؟", null, null, 10],
      ],
      null,
      "fa",
    ];
    const result = parseGoogleTranslateResponse(mockPayload);
    expect(result.translatedText).toBe("Hello world. How are you?");
    expect(result.detectedSourceLang).toBe("fa");
  });

  it("throws on malformed Google Translate response", () => {
    expect(() => parseGoogleTranslateResponse({})).toThrow();
    expect(() => parseGoogleTranslateResponse([[]])).toThrow();
  });
});

describe("OpenAI-compatible provider", () => {
  const settings: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    provider: "openai",
    openaiBaseUrl: "https://api.example.com/v1/",
    openaiApiKey: "sk-test-key",
    openaiModel: "gpt-4o-mini",
    sourceLang: "fa",
    targetLang: "en",
  };

  it("builds chat completions request with auth header and clean prompt", () => {
    const req = buildOpenAIRequest("سلام", "fa", "en", settings);
    expect(req.url).toBe("https://api.example.com/v1/chat/completions");
    expect(req.init.method).toBe("POST");
    expect((req.init.headers as Record<string, string>).Authorization).toBe(
      "Bearer sk-test-key"
    );
    const body = JSON.parse(String(req.init.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
    };
    expect(body.model).toBe("gpt-4o-mini");
    expect(body.messages[1].content).toBe("سلام");
  });

  it("parses OpenAI chat completions response", () => {
    const res = parseOpenAIResponse({
      choices: [{ message: { content: "  Hello  " } }],
    });
    expect(res.translatedText).toBe("Hello");
  });

  it("throws if API key is missing", () => {
    expect(() =>
      buildOpenAIRequest("Hi", "auto", "fa", {
        ...settings,
        openaiApiKey: "",
      })
    ).toThrow(/API key is missing/i);
  });
});

describe("LibreTranslate provider", () => {
  const settings: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    provider: "libretranslate",
    libreTranslateUrl: "https://lt.local/translate",
    libreTranslateApiKey: "lt-key-123",
  };

  it("builds LibreTranslate JSON payload and normalizes zh-CN to zh", () => {
    const req = buildLibreTranslateRequest("Hello", "en", "zh-CN", settings);
    expect(req.url).toBe("https://lt.local/translate");
    const body = JSON.parse(String(req.init.body)) as Record<string, string>;
    expect(body).toEqual({
      q: "Hello",
      source: "en",
      target: "zh",
      format: "text",
      api_key: "lt-key-123",
    });
  });

  it("parses LibreTranslate response and detected language", () => {
    const res = parseLibreTranslateResponse({
      translatedText: "Hallo Welt",
      detectedLanguage: { language: "en", confidence: 99 },
    });
    expect(res).toEqual({
      translatedText: "Hallo Welt",
      detectedSourceLang: "en",
    });
  });

  it("routes translateText through mocked fetch for selected provider", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ translatedText: "سلام" }),
    })) as unknown as typeof fetch;

    const result = await translateText(
      "Hello",
      { ...settings, targetLang: "fa" },
      undefined,
      fetchMock
    );
    expect(result.translatedText).toBe("سلام");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
