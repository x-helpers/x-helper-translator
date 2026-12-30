import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const rootDir = path.resolve(process.cwd());

function readJson(filePath: string): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as Record<
    string,
    unknown
  >;
}

describe("built extension manifests and artifacts", () => {
  it("validates dist/chrome/manifest.json and referenced assets", () => {
    const chromeDir = path.join(rootDir, "dist/chrome");
    const manifestPath = path.join(chromeDir, "manifest.json");
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = readJson(manifestPath);
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBe("x-helper-translator");
    expect(manifest.permissions).toContain("identity");
    expect(manifest.background).toEqual({ service_worker: "background.js" });
    expect(manifest.browser_specific_settings).toBeUndefined();

    for (const rel of [
      "background.js",
      "content.js",
      "popup/popup.html",
      "popup/popup.css",
      "popup/popup.js",
      "options/options.html",
      "options/options.css",
      "options/options.js",
      "donate/qr-btc.svg",
      "donate/metamask.svg",
      "icons/icon-16.png",
      "icons/icon-32.png",
      "icons/icon-48.png",
      "icons/icon-128.png",
    ]) {
      const full = path.join(chromeDir, rel);
      expect(fs.existsSync(full), `Missing ${rel} in dist/chrome`).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });

  it("builds the Google client ID into both browsers", () => {
    const { googleClientId } = readJson(path.join(rootDir, "package.json"));
    expect(googleClientId).toMatch(/\.apps\.googleusercontent\.com$/);
    for (const target of ["chrome", "firefox"]) {
      const file = path.join(rootDir, "dist", target, "options/options.js");
      expect(fs.readFileSync(file, "utf8")).toContain(googleClientId);
    }
  });

  it("validates dist/firefox/manifest.json and referenced assets", () => {
    const firefoxDir = path.join(rootDir, "dist/firefox");
    const manifestPath = path.join(firefoxDir, "manifest.json");
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = readJson(manifestPath);
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name).toBe("x-helper-translator");
    expect(manifest.permissions).toContain("identity");
    expect(manifest.background).toEqual({ scripts: ["background.js"] });
    expect(manifest.browser_specific_settings).toEqual({
      gecko: {
        id: "x-helper-translator@chalist.dev",
        strict_min_version: "140.0",
        data_collection_permissions: {
          required: [
            "websiteContent",
            "personalCommunications",
            "authenticationInfo",
          ],
        },
      },
      gecko_android: { strict_min_version: "142.0" },
    });

    for (const rel of [
      "background.js",
      "content.js",
      "popup/popup.html",
      "popup/popup.css",
      "popup/popup.js",
      "options/options.html",
      "options/options.css",
      "options/options.js",
      "donate/qr-btc.svg",
      "donate/metamask.svg",
      "icons/icon-16.png",
      "icons/icon-32.png",
      "icons/icon-48.png",
      "icons/icon-128.png",
    ]) {
      const full = path.join(firefoxDir, rel);
      expect(fs.existsSync(full), `Missing ${rel} in dist/firefox`).toBe(true);
      expect(fs.statSync(full).size).toBeGreaterThan(0);
    }
  });
});
