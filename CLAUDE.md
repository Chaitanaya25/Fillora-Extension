# CLAUDE.md — Fillora Extension

Instructions for any AI agent (Claude Code or otherwise) working in this repository.

## What this project is

Fillora Extension is a Chrome browser extension (Manifest V3) that lets a
user save their personal information once into a local/cloud "vault" and
then autofill web forms (job applications, school/government forms,
insurance forms) with one click, including attaching saved documents
(e.g. a resume) where a form has a file-upload field.

This is a **separate codebase** from the Fillora marketing website
(Next.js). Do not assume website conventions apply here unless this file
or ARCHITECTURE.md says so explicitly — this project has its own build
system, its own permission model, and its own hard rules below.

## Hard rules (non-negotiable)

1. **Manifest V3 only.** No Manifest V2 patterns (no persistent background
   pages, no remote code execution, no `eval`). Background logic lives in
   a service worker that can be terminated and restarted at any time —
   never assume in-memory state survives between events.
2. **Minimum permission scope.** Request only the permissions the current
   feature actually needs. Do not add `<all_urls>`, `tabs`, or broad host
   permissions speculatively "for later." Justify every permission in
   `manifest.json` with a one-line comment (in this doc or a PR
   description) explaining why it's needed.
3. **No arbitrary DOM injection without user intent.** The content script
   only fills a form field when the user has explicitly triggered
   autofill (button click in the popup, or an explicit per-field
   trigger) — never autofill silently on page load or without a visible
   user action that caused it.
4. **No fabricated user-facing claims.** Do not write marketing copy,
   fake reviews, fake user counts, or invented security certifications
   anywhere in the UI. If a claim needs to be made (e.g. "your data is
   encrypted"), it must be true of the actual implementation at the time
   it's written, not aspirational.
5. **No icon library dependencies.** Same rule as the marketing site:
   hand-drawn/custom SVG icons only, matching the Fillora brand's flat
   sticker aesthetic. No Lucide, Heroicons, Font Awesome, etc.
6. **Sensitive data handling is not optional-later.** Any field that
   could contain sensitive personal data (SSN-like numbers, government ID
   numbers, financial account numbers) must never be logged, never sent
   in analytics events, and never stored in plaintext once cloud sync
   exists (see ARCHITECTURE.md §Security).
7. **No telemetry/analytics without explicit user consent**, and no
   third-party analytics SDK that phones home with page-content data —
   this extension reads sensitive form data by nature, so its own
   telemetry surface must stay minimal and auditable.
8. **Match brand tokens from the marketing site**, don't reinvent them.
   Colors, fonts, and the sticker/outline visual language are inherited
   by reference from the website's DESIGN.md — see this repo's own
   `DESIGN.md` for the condensed popup-UI version.

## Free vs. Pro tier boundaries (keep in sync with website Pricing.tsx)

- **Free:** 1 profile, 1 resume/document upload, local-only storage (no
  cloud sync), unlimited autofills within that single profile.
- **Pro:** multiple profiles, multiple resume/document uploads, cloud
  sync via Google OAuth, cross-device access.

If a feature request would blur this boundary, flag it back to the user
rather than silently implementing a tier change — this boundary is also
advertised on the public marketing site and must stay consistent.

## Before making changes

- Read ARCHITECTURE.md before touching content-script ↔ background
  worker ↔ popup message-passing — the message contract is intentionally
  documented there so it doesn't drift silently across files.
- Read PRD.md before adding or changing a feature — confirm it's in
  current scope (see PRD's Phase breakdown) before building it.
- Check TASKS.md for current phase status before starting new work.

## Code style

- TypeScript throughout, strict mode on.
- No unrelated refactors bundled into a feature change — minimal, targeted
  diffs, matching the working style already established for this
  project's sibling repo (the marketing site).
- Every new permission, every new external network call, and every new
  piece of stored user data gets a one-line justification comment at the
  point it's introduced.

## Permissions currently in use (manifest.json)

JSON can't hold inline comments, so per rule 2 the justification for each
permission lives here instead — update this list whenever manifest.json's
`permissions`/`host_permissions` change.

- **`storage`** (Phase 1) — `chrome.storage.local` is the only place the
  vault (profile, addresses, resume blob) is persisted; Free tier is
  local-only per ARCHITECTURE.md §3.
- **`activeTab`** (Phase 1) — grants temporary access to the tab the user
  is looking at only after they've interacted with the extension (opened
  the popup), so the background worker can inject the content script and
  read/fill that tab's form without a standing `host_permissions` grant
  over `<all_urls>`.
- **`scripting`** (Phase 1) — `chrome.scripting.executeScript` is how the
  content script reaches the page at all; it's injected on demand from
  the background worker only in direct response to the user clicking
  "Autofill this page" (CLAUDE.md rule 3), never declared as a static
  `content_scripts` entry, so it never runs on page load or on tabs the
  user hasn't acted on.

No `host_permissions` entry exists — `activeTab` covers the one tab the
user is actively autofilling, which is all Phase 1 needs.

No `web_accessible_resources` entry exists either. An earlier version of
the content-script build shared a Rollup chunk (`messages.ts`) with
background.ts, which then had to be dynamically `import()`-ed by the
injected script at runtime — a page-initiated fetch of an extension
resource, which Chrome only allows for origins listed in
`web_accessible_resources`. That broke on `file://` test pages (whose
origin wasn't listed) and was unnecessary exposure on real http(s) pages
too. Fixed by building the content script as its own single-entry bundle
(`vite.content.config.ts`) with zero runtime imports — see that file's
comment. `chrome.scripting.executeScript({ files: [...] })` injects a
self-contained file directly, which needs no manifest declaration at all.
