# x-live-translator

A lightweight, cross-browser extension (Google Chrome & Mozilla Firefox, Manifest V3) that shows a floating translate button inside the corner of any focused editable text field. Clicking it (or pressing `Alt+T`) translates the field's text into your target language and replaces it safely in-place, with one-click Undo.

## Features

- **Works everywhere:** supports `<input>` (text, search, email, url), `<textarea>`, and rich-text `[contenteditable]` / `[role="textbox"]` editors (X/Twitter, Gmail, Slack, Telegram Web, LinkedIn, Notion, etc.).
- **Isolated Shadow DOM UI:** floating corner icon never injects nodes into the page's form or editor DOM, respects RTL/LTR direction, and stays aligned on scroll and resize.
- **Framework-safe replacement + Undo:** uses native value setters and proper `input`/`change` events for React/Vue/Angular/Svelte, `execCommand('insertText')` with `beforeinput`/`input` fallback for rich editors, and one-click Undo to revert.
- **Multiple translation providers (via background script):**
  - **Google Translate** (default, free, zero-config)
  - **OpenAI-compatible Chat Completions API** (custom Base URL, API key, model)
  - **LibreTranslate** (custom endpoint URL + optional API key)
- **Settings & controls:** Popup + Options page with target/source language selectors, global toggle, per-site disable toggle, and `Alt+T` keyboard shortcut.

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
