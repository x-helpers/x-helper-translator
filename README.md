<img width="1280" height="640" alt="x-helper-translator" src="assets/brand/social-preview.png" />

# x-helper-translator

**[Download the latest version](https://x-helpers.github.io/x-helper-translator/)** for Chrome and Firefox · [All releases](https://github.com/x-helpers/x-helper-translator/releases)

[![Firefox Add-on](https://img.shields.io/amo/v/x-helper-translator?label=Firefox%20Add-on&logo=firefox-browser&logoColor=white&color=FF7139)](https://addons.mozilla.org/en-US/firefox/addon/x-helper-translator/)

A lightweight, cross-browser extension (Google Chrome & Mozilla Firefox, Manifest V3) that shows a floating translate button inside the corner of any focused editable text field. Clicking it (or pressing `Alt+Shift+T`) translates the field's text into your target language and replaces it safely in-place, with one-click Undo.

## Features

- **Works everywhere:** supports `<input>` (text, search, email, url), `<textarea>`, and rich-text `[contenteditable]` / `[role="textbox"]` editors (X/Twitter, Gmail, Slack, Telegram Web, LinkedIn, Notion, etc.).
- **Isolated Shadow DOM UI:** floating corner icon never injects nodes into the page's form or editor DOM, respects RTL/LTR direction, and stays aligned on scroll and resize.
- **Framework-safe replacement + Undo:** uses native value setters and proper `input`/`change` events for React/Vue/Angular/Svelte, `execCommand('insertText')` with `beforeinput`/`input` fallback for rich editors, and one-click Undo to revert.
- **Your icon, your place:** a dot with your own colors, a glass "xt" badge or the extension icon, in any of 9 spots inside the field or 8 around it.
- **Translation providers:**
  - Online: Google Translate (default, no key), MyMemory (no key), LibreTranslate, DeepL, Microsoft Translator
  - AI with your own API key: OpenAI, Claude, Gemini, DeepSeek, Mistral, Groq, OpenRouter, or any OpenAI-compatible server
- **Custom shortcut:** `Alt+Shift+T` by default. It follows the physical key, so it also works on Persian, Arabic or Russian keyboard layouts.
- **Backup:** export and import settings as JSON, or save them to Google Drive in `.x-helpers/x-helper-translator`. API keys are only included if you ask for it.
- **Popup controls:** languages, provider, global switch and per-site switch.

API keys are kept in this browser only (`storage.local`) and are never synced.

## Google Drive setup

Users have nothing to set up: they press **Save to Drive** and sign in. The Google OAuth client ID (a public identifier, not a secret) is `googleClientId` in `package.json`.

The client is of type **Web application**, and its "Authorized redirect URIs" in Google Cloud must list every build:

- Chrome, download page: `https://mlonbdnegjjfhfdhjlmhbbdhldcaabdk.chromiumapp.org/`
- Chrome Web Store: `https://<store extension ID>.chromiumapp.org/`
- Firefox: `http://127.0.0.1/mozoauth2/1a5464f2df223cc12a806a523d8dcf553ad773e1`

A fork needs its own client ID and addresses.

The extension asks only for the `drive.file` permission, so it can see just the files it created.

## Development & Build

```bash
npm install
npm run typecheck
npm test
npm run build
```

Build outputs:

- Chrome unpacked extension: `dist/chrome`
- Firefox unpacked extension: `dist/firefox`

You can also build a single target with `npm run build:chrome` or `npm run build:firefox`.

## Releases

Every push to `main` runs `.github/workflows/release.yml`. It tests and builds the extension, publishes a GitHub release with the Chrome and Firefox files and a list of changes, and updates the [download page](https://x-helpers.github.io/x-helper-translator/).

- **Version:** a commit that starts with `feat:` raises the middle number, `feat!:` or `fix!:` the first, anything else the last. To choose a version yourself, set a higher one in `package.json`.
- **List of changes:** made from the commit messages. Lines that start with `-` in a commit's body are listed instead of its title.

Work on `dev` and merge into `main` to release.

## Loading in Google Chrome

1. Run `npm run build` to generate `dist/chrome`.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `dist/chrome` folder.

## Loading in Mozilla Firefox

1. Run `npm run build` to generate `dist/firefox`.
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Click **Load Temporary Add-on...**.
4. Select `dist/firefox/manifest.json`.

Firefox removes temporary add-ons when it closes. A permanent install needs a file signed by Mozilla.

<img src="assets/brand/x-helper-translator-512.png" alt="" width="112">
