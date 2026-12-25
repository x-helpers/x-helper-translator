import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript build script
import { notesToHtml, renderSite } from "../scripts/build-site.mjs";
// @ts-expect-error plain JavaScript build script
import { nextVersion, releaseNotes } from "../scripts/release-info.mjs";

const commit = (title: string, body = "") => ({ title, body });

describe("release version", () => {
  it("uses package.json first, then follows the commits", () => {
    expect(nextVersion("1.1.0", null, [])).toBe("1.1.0");
    expect(nextVersion("2.0.0", "v1.9.9", [])).toBe("2.0.0");
    expect(nextVersion("1.1.0", "v1.1.0", [commit("Update text")])).toBe("1.1.1");
    expect(nextVersion("1.1.0", "v1.9.3", [commit("fix: a"), commit("feat: b")])).toBe("1.10.0");
    expect(nextVersion("1.1.0", "v1.2.0", [commit("feat(ui)!: c")])).toBe("2.0.0");
  });
});

describe("release notes", () => {
  it("groups commits and prefers the bullets in a commit body", () => {
    expect(
      releaseNotes([
        commit("feat: settings", "Intro\n- Tabs\n- Donate page\n\nCo-Authored-By: x"),
        commit("fix(popup): wrong label"),
        commit("ci: hidden"),
        commit("tidy up"),
      ])
    ).toBe(
      "### New\n- Tabs\n- Donate page\n\n### Fixed\n- Wrong label\n\n### Changed\n- Tidy up\n"
    );
    expect(releaseNotes([commit("ci: x")])).toContain("internal");
  });
});

describe("download page", () => {
  const release = (tag: string, date: string) => ({
    tag_name: tag,
    html_url: `https://github.com/x/${tag}`,
    published_at: date,
    draft: false,
    prerelease: false,
    body: "### New\n- <b>One</b>",
    assets: ["chrome-store", "chrome", "firefox"].map((b) => ({
      name: `x-helper-translator-${b}.zip`,
      size: 60000,
      browser_download_url: `https://dl/${tag}/${b}.zip`,
    })),
  });

  it("links the newest release and escapes its notes", () => {
    const html = renderSite("{{VERSION}} {{CHROME_URL}} {{HISTORY}}", [
      release("v1.1.0", "2026-01-01T00:00:00Z"),
      release("v1.2.0", "2026-02-01T00:00:00Z"),
      { ...release("v9.0.0", "2026-03-01T00:00:00Z"), draft: true },
    ]);
    expect(html).toMatch(/^1\.2\.0 https:\/\/dl\/v1\.2\.0\/chrome\.zip /);
    expect(html).toContain("&lt;b&gt;One");
    expect(html).not.toContain("v9.0.0");
  });

  it("closes lists", () => {
    expect(notesToHtml("- a\n- b\n\ntext")).toBe("<ul><li>a</li><li>b</li></ul><p>text</p>");
  });
});
