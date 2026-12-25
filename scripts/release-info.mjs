/**
 * Works out the next version and its list of changes from the commits since
 * the last release. In GitHub Actions it writes release-notes.md and the step
 * outputs "version" and "is_new".
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)$/;
const TITLE = /^(\w+)(?:\([^)]*\))?(!)?:\s*(.+)$/;
const SECTIONS = { feat: "New", fix: "Fixed" };
// Commits that change nothing for people who use the extension
const INTERNAL = new Set(["ci", "chore", "test", "build", "style"]);

function parse(version) {
  const match = SEMVER.exec(version);
  if (!match) throw new Error(`Not a version number: ${version}`);
  return match.slice(1).map(Number);
}

export function compareVersions(a, b) {
  const [x, y] = [parse(a), parse(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/** commits: [{ title, body }]; lastVersion is null before the first release. */
export function nextVersion(packageVersion, lastVersion, commits) {
  if (!lastVersion || compareVersions(packageVersion, lastVersion) > 0) {
    return packageVersion;
  }
  const [major, minor, patch] = parse(lastVersion);
  const types = commits.map((c) => TITLE.exec(c.title));
  const breaking =
    types.some((t) => t?.[2]) ||
    commits.some((c) => /^BREAKING CHANGE:/m.test(c.body));
  if (breaking) return `${major + 1}.0.0`;
  if (types.some((t) => t?.[1] === "feat")) return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

export function releaseNotes(commits) {
  const groups = { New: [], Fixed: [], Changed: [] };
  for (const { title, body } of commits) {
    const match = TITLE.exec(title);
    if (match && INTERNAL.has(match[1])) continue;
    const text = match ? match[3] : title;
    const bullets = body
      .split("\n")
      .filter((line) => line.startsWith("- "))
      .map((line) => line.slice(2).trim());
    groups[SECTIONS[match?.[1]] ?? "Changed"].push(
      ...(bullets.length ? bullets : [text[0].toUpperCase() + text.slice(1)])
    );
  }
  const parts = Object.entries(groups)
    .filter(([, items]) => items.length)
    .map(([name, items]) => `### ${name}\n${items.map((i) => `- ${i}`).join("\n")}`);
  return parts.length
    ? `${parts.join("\n\n")}\n`
    : "### Changed\n- Small internal improvements\n";
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function readCommits(range) {
  return git("log", "--no-merges", "--reverse", "--format=%s%x1f%b%x1e", range)
    .split("\x1e")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [title, body = ""] = entry.split("\x1f");
      return { title, body };
    });
}

function main() {
  const versions = (...args) =>
    git("tag", ...args)
      .split("\n")
      .filter((tag) => SEMVER.test(tag))
      .sort(compareVersions);

  // Running the workflow again for a released commit keeps its version.
  const here = versions("--points-at", "HEAD").at(-1);
  const last = here ?? versions("--merged", "HEAD").at(-1) ?? null;
  const pkg = JSON.parse(
    fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")
  );
  const commits = here ? [] : readCommits(last ? `${last}..HEAD` : "HEAD");
  const version = here
    ? here.replace(/^v/, "")
    : nextVersion(pkg.version, last, commits);

  if (!here) fs.writeFileSync("release-notes.md", releaseNotes(commits));
  const output = `version=${version}\nis_new=${!here}\n`;
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, output);
  }
  console.log(output);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
