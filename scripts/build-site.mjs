/**
 * Builds the download page.
 * Usage: node scripts/build-site.mjs <releases.json> <output folder>
 * releases.json is the answer of GitHub's "list releases" API.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HISTORY = 8;

export function escapeHtml(text) {
  return String(text).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

/** Handles only what release notes use: "### " headings, "- " items and text. */
export function notesToHtml(markdown) {
  let html = "";
  let inList = false;
  for (const raw of String(markdown ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (inList && !line.startsWith("- ")) {
      html += "</ul>";
      inList = false;
    }
    if (!line) continue;
    if (line.startsWith("- ")) {
      if (!inList) html += "<ul>";
      inList = true;
      html += `<li>${escapeHtml(line.slice(2))}</li>`;
    } else if (/^#+ /.test(line)) {
      html += `<h4>${escapeHtml(line.replace(/^#+ /, ""))}</h4>`;
    } else {
      html += `<p>${escapeHtml(line)}</p>`;
    }
  }
  return inList ? `${html}</ul>` : html;
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function renderSite(template, releases) {
  const published = releases
    .filter((r) => !r.draft && !r.prerelease)
    .sort((a, b) => b.published_at.localeCompare(a.published_at));
  const latest = published[0];
  if (!latest) throw new Error("There is no published release to show.");

  const asset = (browser) => {
    const found = latest.assets.find(
      (a) => a.name === `x-helper-translator-${browser}.zip`
    );
    if (!found) throw new Error(`${latest.tag_name} has no ${browser} file.`);
    return found;
  };
  const size = (file) => `${Math.max(1, Math.round(file.size / 1024))} KB`;
  const history = published
    .slice(0, HISTORY)
    .map(
      (r) =>
        `<article class="release"><header><h3><a href="${escapeHtml(r.html_url)}">${escapeHtml(r.tag_name)}</a></h3>` +
        `<time datetime="${escapeHtml(r.published_at)}">${formatDate(r.published_at)}</time></header>` +
        `<div>${notesToHtml(r.body)}</div></article>`
    )
    .join("\n");

  const values = {
    VERSION: escapeHtml(latest.tag_name.replace(/^v/, "")),
    DATE: formatDate(latest.published_at),
    CHROME_URL: escapeHtml(asset("chrome").browser_download_url),
    CHROME_SIZE: size(asset("chrome")),
    FIREFOX_URL: escapeHtml(asset("firefox").browser_download_url),
    FIREFOX_SIZE: size(asset("firefox")),
    HISTORY: history,
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in values)) throw new Error(`Unknown placeholder: ${name}`);
    return values[name];
  });
}

function main([releasesFile, outDir]) {
  if (!releasesFile || !outDir) {
    throw new Error("Usage: build-site.mjs <releases.json> <output folder>");
  }
  const releases = JSON.parse(fs.readFileSync(releasesFile, "utf8"));
  const site = path.join(root, "site");
  const template = fs.readFileSync(path.join(site, "index.html"), "utf8");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.cpSync(site, outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "index.html"), renderSite(template, releases));
  fs.copyFileSync(path.join(root, "assets/icon.svg"), path.join(outDir, "icon.svg"));
  fs.copyFileSync(
    path.join(root, "assets/brand/social-preview.png"),
    path.join(outDir, "social-preview.png")
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
