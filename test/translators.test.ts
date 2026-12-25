import { describe, expect, it, vi } from "vitest";
import { PROVIDERS } from "../src/shared/providers";
import { normalizeSettings } from "../src/shared/settings";
import {
  buildGoogleTranslateUrl,
  listModels,
  parseAnthropicResponse,
  parseGoogleTranslateResponse,
  parseOpenAIResponse,
  splitByBytes,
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

type Call = { url: string; init: RequestInit };

function fakeFetch(body: unknown, status = 200) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    return { ok: status < 400, status, json: async () => body };
  });
  return { calls, fetchFn: fn as unknown as typeof fetch };
}

const headersOf = (call: Call) => call.init.headers as Record<string, string>;
const bodyOf = (call: Call) =>
  JSON.parse(String(call.init.body)) as Record<string, any>;

const chatAnswer = { choices: [{ message: { content: "  Hello  " } }] };

describe("AI providers", () => {
  const openAiStyle = PROVIDERS.filter((p) => p.api === "openai");

  it.each(openAiStyle.map((p) => [p.id, p] as const))(
    "%s sends the key and model to its own server",
    async (id, info) => {
      const { calls, fetchFn } = fakeFetch(chatAnswer);
      const settings = normalizeSettings({
        provider: id,
        apiKeys: { [id]: "test-key" },
        providerConfig: { [id]: { model: "some-model" } },
      });
      const result = await translateText("سلام", settings, undefined, fetchFn);
      expect(result.translatedText).toBe("Hello");
      expect(calls[0].url).toBe(`${info.baseUrl}/chat/completions`);
      expect(headersOf(calls[0]).Authorization).toBe("Bearer test-key");
      expect(bodyOf(calls[0]).model).toBe("some-model");
      expect(bodyOf(calls[0]).messages[1].content).toBe("سلام");
    }
  );

  it("asks for a key before contacting a provider that needs one", async () => {
    for (const info of PROVIDERS.filter((p) => p.key === "required")) {
      const { fetchFn } = fakeFetch({});
      await expect(
        translateText("Hi", normalizeSettings({ provider: info.id }), undefined, fetchFn)
      ).rejects.toThrow(/needs an API key/);
      expect(fetchFn).not.toHaveBeenCalled();
    }
  });

  it("calls Claude with its own headers and format", async () => {
    const { calls, fetchFn } = fakeFetch({
      content: [{ type: "thinking" }, { type: "text", text: "Hello" }],
      stop_reason: "end_turn",
    });
    const settings = normalizeSettings({
      provider: "anthropic",
      apiKeys: { anthropic: "k" },
    });
    const result = await translateText("سلام", settings, undefined, fetchFn);
    expect(result.translatedText).toBe("Hello");
    expect(calls[0].url).toBe("https://api.anthropic.com/v1/messages");
    expect(headersOf(calls[0])["x-api-key"]).toBe("k");
    expect(bodyOf(calls[0]).messages).toEqual([{ role: "user", content: "سلام" }]);
  });

  it("does not return cut-off or refused answers as a translation", () => {
    expect(() =>
      parseAnthropicResponse({ stop_reason: "refusal", content: [] })
    ).toThrow(/declined/);
    expect(() =>
      parseAnthropicResponse({
        stop_reason: "max_tokens",
        content: [{ type: "text", text: "Hal" }],
      })
    ).toThrow(/too long/);
    expect(() =>
      parseOpenAIResponse({
        choices: [{ finish_reason: "length", message: { content: "Hal" } }],
      })
    ).toThrow(/too long/);
  });

  it("shows the provider's own error message", async () => {
    const { fetchFn } = fakeFetch({ error: { message: "Bad key" } }, 401);
    const settings = normalizeSettings({
      provider: "groq",
      apiKeys: { groq: "k" },
    });
    await expect(
      translateText("Hi", settings, undefined, fetchFn)
    ).rejects.toThrow("Groq request failed (HTTP 401): Bad key");
  });

  it("lists models without Gemini's prefix", async () => {
    const { calls, fetchFn } = fakeFetch({
      data: [{ id: "models/b" }, { id: "models/a" }],
    });
    const settings = normalizeSettings({
      provider: "gemini",
      apiKeys: { gemini: "k" },
    });
    expect(await listModels(settings, fetchFn)).toEqual(["a", "b"]);
    expect(calls[0].url).toMatch(/\/v1beta\/openai\/models$/);
  });
});

describe("online providers", () => {
  it("uses DeepL's free host for free keys", async () => {
    const answer = {
      translations: [{ text: "Hallo", detected_source_language: "EN" }],
    };
    for (const [key, host] of [
      ["abc:fx", "https://api-free.deepl.com"],
      ["abc", "https://api.deepl.com"],
    ]) {
      const { calls, fetchFn } = fakeFetch(answer);
      const settings = normalizeSettings({
        provider: "deepl",
        targetLang: "zh-CN",
        apiKeys: { deepl: key },
      });
      const result = await translateText("Hi", settings, undefined, fetchFn);
      expect(result).toEqual({ translatedText: "Hallo", detectedSourceLang: "en" });
      expect(calls[0].url).toBe(`${host}/v2/translate`);
      expect(bodyOf(calls[0])).toEqual({ text: ["Hi"], target_lang: "ZH-HANS" });
    }
  });

  it("sends Microsoft's region and language code", async () => {
    const { calls, fetchFn } = fakeFetch([
      { detectedLanguage: { language: "en" }, translations: [{ text: "你好" }] },
    ]);
    const settings = normalizeSettings({
      provider: "microsoft",
      targetLang: "zh-CN",
      apiKeys: { microsoft: "k" },
      providerConfig: { microsoft: { region: "westeurope" } },
    });
    const result = await translateText("Hi", settings, undefined, fetchFn);
    expect(result.translatedText).toBe("你好");
    expect(new URL(calls[0].url).searchParams.get("to")).toBe("zh-Hans");
    expect(headersOf(calls[0])["Ocp-Apim-Subscription-Region"]).toBe("westeurope");
  });

  it("sends LibreTranslate to the user's own server", async () => {
    const { calls, fetchFn } = fakeFetch({
      translatedText: "سلام",
      detectedLanguage: { language: "en" },
    });
    const settings = normalizeSettings({
      provider: "libretranslate",
      targetLang: "zh-CN",
      apiKeys: { libretranslate: "lt" },
      providerConfig: { libretranslate: { baseUrl: "https://lt.local/translate" } },
    });
    await translateText("Hello", settings, { sourceLang: "en" }, fetchFn);
    expect(calls[0].url).toBe("https://lt.local/translate");
    expect(bodyOf(calls[0])).toEqual({
      q: "Hello",
      source: "en",
      target: "zh",
      format: "text",
      api_key: "lt",
    });
  });

  it("splits long text for MyMemory and joins the pieces back", async () => {
    const sizes: number[] = [];
    const echo = (async (input: string) => {
      const q = new URL(input).searchParams.get("q") ?? "";
      sizes.push(new TextEncoder().encode(q).length);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          responseStatus: 200,
          responseData: { translatedText: q },
        }),
      };
    }) as unknown as typeof fetch;
    const text = `${"سلام دنیا. ".repeat(40)}\n\n${"خداحافظ ".repeat(50)}`;
    const settings = normalizeSettings({ provider: "mymemory" });
    const result = await translateText(text, settings, undefined, echo);
    expect(sizes.length).toBeGreaterThan(1);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(480);
    expect(result.translatedText).toBe(text);
  });

  it("asks MyMemory again when auto-detect returns no translation", async () => {
    const pairs: string[] = [];
    const fetchFn = (async (input: string) => {
      const pair = new URL(input).searchParams.get("langpair") ?? "";
      pairs.push(pair);
      const translatedText = pair === "fa|en" ? "Hello" : null;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          responseStatus: 200,
          responseData: { translatedText, detectedLanguage: "pes" },
        }),
      };
    }) as unknown as typeof fetch;
    const settings = normalizeSettings({ provider: "mymemory" });
    const result = await translateText("سلام", settings, undefined, fetchFn);
    expect(pairs).toEqual(["Autodetect|en", "fa|en"]);
    expect(result.translatedText).toBe("Hello");
  });

  it("never loses text when splitting", () => {
    for (const text of ["", "a", "x".repeat(1200), "یک دو سه! ".repeat(200), "\n\na\n"]) {
      expect(splitByBytes(text, 480).join("")).toBe(text);
    }
  });
});
