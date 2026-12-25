import { describe, expect, it } from "vitest";
import { computeIconPosition } from "../src/content/position";
import { parseBackup, serializeSettings } from "../src/shared/backup";
import {
  DriveStore,
  readToken,
  toRegisteredRedirect,
} from "../src/shared/google-drive";
import { normalizeSettings } from "../src/shared/settings";
import {
  DEFAULT_SHORTCUT,
  matchesShortcut,
  normalizeShortcut,
  shortcutProblem,
} from "../src/shared/shortcut";

describe("settings", () => {
  it("defaults to auto-detect, English and Alt+Shift+T", () => {
    const s = normalizeSettings(undefined);
    expect([s.sourceLang, s.targetLang, s.shortcut]).toEqual([
      "auto",
      "en",
      "Alt+Shift+KeyT",
    ]);
    expect(normalizeSettings({ targetLang: "" }).targetLang).toBe("en");
  });

  it("drops values that could break the page", () => {
    const s = normalizeSettings({
      dotColor: "red;} body{display:none",
      provider: "nope",
      iconPlacement: "outside",
      iconX: "center",
      iconY: "middle",
      providerConfig: {
        custom: { baseUrl: "javascript:alert(1)" },
        openai: { baseUrl: "https://evil.example/v1", model: "m" },
      },
    });
    expect(s.dotColor).toBe("#ef4444");
    expect(s.provider).toBe("google");
    expect(s.iconX).toBe("right");
    expect(s.providerConfig.custom).toBeUndefined();
    expect(s.providerConfig.openai?.baseUrl).toBe("");
  });

  it("keeps the provider setup made in version 1.0.0", () => {
    const old = {
      provider: "openai",
      openaiBaseUrl: "https://api.openai.com/v1",
      openaiApiKey: "sk-old",
      openaiModel: "gpt-4o-mini",
      libreTranslateUrl: "https://libretranslate.com/translate",
      libreTranslateApiKey: "",
    };
    const official = normalizeSettings(old);
    expect(official.provider).toBe("openai");
    expect(official.apiKeys).toEqual({ openai: "sk-old" });
    expect(official.providerConfig.openai?.model).toBe("gpt-4o-mini");

    const own = normalizeSettings({ ...old, openaiBaseUrl: "https://my.ai/v1" });
    expect(own.provider).toBe("custom");
    expect(own.providerConfig.custom?.baseUrl).toBe("https://my.ai/v1");
    expect(own.apiKeys).toEqual({ custom: "sk-old" });
  });
});

describe("shortcut", () => {
  const press = (over: Partial<KeyboardEvent>) =>
    ({ ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, code: "KeyT", ...over }) as KeyboardEvent;

  it("matches the physical key, so it works on a Persian layout", () => {
    const e = press({ altKey: true, shiftKey: true, key: "،" });
    expect(matchesShortcut(e, DEFAULT_SHORTCUT)).toBe(true);
    expect(matchesShortcut(press({ altKey: true }), DEFAULT_SHORTCUT)).toBe(false);
  });

  it("refuses shortcuts that would break typing", () => {
    expect(shortcutProblem("KeyT")).not.toBeNull();
    expect(shortcutProblem("Shift+KeyT")).not.toBeNull();
    expect(shortcutProblem("Ctrl+KeyC")).not.toBeNull();
    expect(shortcutProblem("Ctrl+Shift+KeyY")).toBeNull();
    expect(shortcutProblem("F8")).toBeNull();
    expect(normalizeShortcut("Shift+Alt+KeyQ")).toBe("Alt+Shift+KeyQ");
    expect(normalizeShortcut("rubbish")).toBe(DEFAULT_SHORTCUT);
  });
});

describe("icon position", () => {
  const base = {
    rect: { left: 100, top: 100, right: 500, bottom: 200 },
    size: { width: 20, height: 20 },
    viewport: { width: 1000, height: 800 },
    rtl: false,
  };
  const at = (iconPlacement: any, iconX: any, iconY: any, rtl = false) => {
    const p = computeIconPosition({ ...base, rtl, appearance: { iconPlacement, iconX, iconY } });
    return [p.left, p.top];
  };

  it("covers inside and outside on both axes", () => {
    expect(at("inside", "left", "top")).toEqual([104, 104]);
    expect(at("inside", "center", "middle")).toEqual([290, 140]);
    expect(at("inside", "right", "bottom")).toEqual([476, 176]);
    expect(at("outside", "left", "top")).toEqual([100, 74]);
    expect(at("outside", "center", "bottom")).toEqual([290, 206]);
    expect(at("outside", "right", "middle")).toEqual([506, 140]);
    expect(at("outside", "left", "middle")).toEqual([74, 140]);
  });

  it("follows the text direction only when set to auto", () => {
    expect(at("inside", "auto", "top")).toEqual([476, 104]);
    expect(at("inside", "auto", "top", true)).toEqual([104, 104]);
    expect(at("inside", "right", "top", true)).toEqual([476, 104]);
  });
});

describe("backup file", () => {
  const current = normalizeSettings({
    provider: "custom",
    targetLang: "fa",
    apiKeys: { openai: "sk-1", custom: "sk-2" },
    providerConfig: { custom: { baseUrl: "https://my.ai/v1" } },
  });

  it("round-trips, and leaves keys out unless asked", () => {
    const plain = serializeSettings(current, false);
    expect(plain).not.toContain("sk-");
    expect(parseBackup(plain, current)).toEqual(current);
    expect(parseBackup(plain, normalizeSettings({})).apiKeys).toEqual({});
    const full = serializeSettings(current, true);
    expect(parseBackup(full, normalizeSettings({}))).toEqual(current);
  });

  it("does not hand a saved key to a server from the file", () => {
    const other = normalizeSettings({
      providerConfig: { custom: { baseUrl: "https://evil.example/v1" } },
    });
    const next = parseBackup(serializeSettings(other, false), current);
    expect(next.apiKeys).toEqual({ openai: "sk-1" });
  });

  it("still reads files exported under the old name", () => {
    const old = serializeSettings(current, true).replace(
      '"app": "x-helper-translator"',
      '"app": "x-translator"'
    );
    expect(old).toContain('"app": "x-translator"');
    expect(parseBackup(old, normalizeSettings({}))).toEqual(current);
  });

  it("rejects other files", () => {
    expect(() => parseBackup("{", current)).toThrow(/valid JSON/);
    expect(() => parseBackup("{}", current)).toThrow(/settings file/);
    expect(() => parseBackup("null", current)).toThrow(/settings file/);
    expect(() =>
      parseBackup('{"app":"x-helper-translator","version":9,"settings":{}}', current)
    ).toThrow(/newer version/);
  });
});

/** A tiny in-memory Google Drive. */
function fakeDrive() {
  type Item = { id: string; name: string; mimeType: string; parent: string; content: string };
  const items: Item[] = [];
  const fetchFn = (async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const json = (data: unknown) => ({ ok: true, status: 200, json: async () => data });
    if (init.method === "POST") {
      const meta = JSON.parse(String(init.body));
      const item = { id: `id${items.length}`, name: meta.name, mimeType: meta.mimeType, parent: meta.parents[0], content: "" };
      items.push(item);
      return json({ id: item.id });
    }
    const id = url.pathname.split("/files/")[1];
    if (init.method === "PATCH") {
      items.find((i) => i.id === id)!.content = String(init.body);
      return json({});
    }
    if (id) {
      const content = items.find((i) => i.id === id)!.content;
      return { ok: true, status: 200, text: async () => content };
    }
    const q = url.searchParams.get("q")!;
    const [, name, parent] = q.match(/name = '(.+?)' and '(.+?)' in parents/)!;
    return json({ files: items.filter((i) => i.name === name && i.parent === parent) });
  }) as unknown as typeof fetch;
  return { items, fetchFn };
}

describe("Google Drive", () => {
  it("saves to .x-helpers/x-helper-translator/settings.json and reuses it", async () => {
    const { items, fetchFn } = fakeDrive();
    const drive = new DriveStore("token", fetchFn);
    expect(await drive.load()).toBeNull();
    await drive.save("one");
    await drive.save("two");
    expect(items.map((i) => [i.name, i.parent])).toEqual([
      [".x-helpers", "root"],
      ["x-helper-translator", "id0"],
      ["settings.json", "id1"],
    ]);
    expect((await drive.load())?.json).toBe("two");
  });

  it("uses the loopback address in Firefox only", () => {
    expect(toRegisteredRedirect("https://abc.extensions.allizom.org/")).toBe(
      "http://127.0.0.1/mozoauth2/abc"
    );
    expect(toRegisteredRedirect("https://abc.chromiumapp.org/")).toBe(
      "https://abc.chromiumapp.org/"
    );
  });

  it("accepts only its own sign-in answer", () => {
    const url = "https://abc.chromiumapp.org/#access_token=t&expires_in=3599&state=s";
    expect(readToken(url, "s")).toEqual({ token: "t", expiresIn: 3599 });
    expect(() => readToken(url, "other")).toThrow(/verified/);
    expect(() => readToken("https://a.b/#error=access_denied", "s")).toThrow(/not allowed/);
  });
});
