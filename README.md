# Fillora Extension

Chrome Manifest V3 extension — save your info once, autofill any form.
See `PRD.md` / `ARCHITECTURE.md` / `DESIGN.md` / `TASKS.md` / `CLAUDE.md`
for scope, design, and hard rules; this file is just the dev workflow.

## Setup

```bash
npm install
```

## Build

```bash
npm run build
```

Produces `dist/`. This runs two separate Vite builds:

- the main build (`vite.config.ts`, via `@crxjs/vite-plugin`) — manifest,
  popup, background service worker;
- a second build (`vite.content.config.ts`) that bundles the content
  script into a single dependency-free `dist/content-script.js`. It's
  kept separate deliberately — see the comment at the top of
  `vite.content.config.ts` for why (in short: a shared build with
  background.ts would factor out a chunk that then needs
  `web_accessible_resources` to be dynamically `import()`-able by the
  page, which is unnecessary exposure and breaks on `file://` origins).

## Typecheck / lint / offline logic check

```bash
npm run typecheck
npm run lint
npm run verify   # runs src/content/fill.ts's logic against test/fixtures/job-application.html in jsdom
```

All three run in CI on every push (`.github/workflows/ci.yml`).

`npm run verify` is a fast, offline sanity check of the field-detection
and fill logic itself. It does **not** exercise the real
popup → background → content `chrome.runtime` message round trip or a
real `chrome.scripting.executeScript` injection — that needs an actual
loaded extension in Chrome, which nothing here can drive (no OS file
picker access to click "Load unpacked", no access to `chrome://extensions`).
Use the manual steps below for that.

## Manual end-to-end verification (real Chrome)

Serve the test fixture over `http://localhost` rather than opening it via
a `file://` path — `file://` origins have their own extra-strict
same-origin rules in Chrome (each `file://` URL is treated as a unique
origin) that don't reflect how the extension behaves on real sites, and
just make debugging noisier. In one terminal:

```bash
npm run serve:fixtures
```

This serves `test/fixtures/` at `http://localhost:4173`.

1. `npm run build`
2. In Chrome: `chrome://extensions` → enable **Developer mode** → **Load
   unpacked** → select the `dist/` folder.
3. Turn off Wi-Fi/networking (to confirm the flow is fully offline).
4. Open `http://localhost:4173/job-application.html`.
5. Click the Fillora toolbar icon, create a profile (with a resume file),
   click **Autofill this page**.
6. Confirm: all text fields and both `<select>`s populate, the resume
   attaches to the file input, and DevTools' Network tab shows zero
   requests during the autofill click.
