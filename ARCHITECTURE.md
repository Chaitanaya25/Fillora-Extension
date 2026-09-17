# ARCHITECTURE.md — Fillora Extension

## 1. High-level components

```
┌─────────────────────┐      ┌──────────────────────┐      ┌────────────────┐
│   Popup UI (React)  │◄────►│  Background Service   │◄────►│ Content Script │
│  (vault, profiles,  │  msg │  Worker (MV3)          │  msg │ (runs on every │
│   settings, OAuth)  │      │  - message router      │      │  page, form    │
└─────────────────────┘      │  - storage orchestrator│      │  detection +   │
                              │  - sync coordinator    │      │  fill logic)   │
                              └──────────┬─────────────┘      └────────────────┘
                                         │
                         ┌───────────────┴────────────────┐
                         │                                 │
                 ┌───────▼────────┐              ┌─────────▼─────────┐
                 │ chrome.storage │              │  Cloud backend      │
                 │   .local        │              │  (Pro tier only,    │
                 │ (Free tier,     │              │  FastAPI + Postgres │
                 │  always used    │              │  + S3 for documents)│
                 │  as local cache)│              └──────────────────────┘
                 └─────────────────┘
```

- **Popup UI**: the extension's visible interface — profile management,
  vault viewer, tier/upgrade status, settings, Google sign-in. React +
  TypeScript, built as a standard MV3 popup (`popup.html` +
  `popup.tsx`).
- **Background service worker**: the only place that owns the "current
  truth" of vault state. Routes messages between the popup and content
  scripts, decides when to read from local storage vs. trigger a cloud
  sync, and owns the OAuth token lifecycle. MV3 service workers are
  ephemeral — this worker must be able to rehydrate its state from
  `chrome.storage` on every wake, never rely on in-memory state
  surviving a termination.
- **Content script**: injected into pages the user is actively filling a
  form on. Responsible for (a) detecting form fields and their likely
  semantic type (name, email, phone, address, etc. — the "field-matching
  engine"), and (b) writing values into the DOM only when instructed by
  a user-triggered autofill message from the popup/background worker.
  Never initiates a fill on its own.

## 2. Message-passing contract

All cross-component communication uses `chrome.runtime.sendMessage` /
`chrome.tabs.sendMessage` with a typed message envelope:

```ts
interface FilloraMessage<T = unknown> {
  type: string;       // e.g. "AUTOFILL_REQUEST", "VAULT_UPDATED", "SYNC_STATUS"
  payload: T;
  source: "popup" | "background" | "content";
}
```

Keep the set of message `type`s centrally defined (e.g.
`src/shared/messages.ts`) and imported by all three components — do not
let popup and content script independently invent overlapping message
shapes. This file is the single source of truth for the wire contract
and should be updated whenever a new message type is added, not
discovered by grepping.

Core message flows:
- `popup → background`: "here's the active tab, detect its fields" /
  "user clicked autofill, here's which profile to use."
- `background → content`: "detect fields on this page" (returns field
  map) / "fill these fields with these values" (only fires after
  explicit user action in the popup).
- `content → background`: field-detection results, fill-success/failure
  status per field.
- `background → popup`: vault state updates, sync status, tier status.

## 3. Storage strategy

- **`chrome.storage.local`** is the source of truth for Free-tier users
  and the local cache for Pro-tier users. All profile data, resume
  metadata, and settings live here by default.
- **Cloud sync (Pro only)**: once a user is signed in via Google OAuth,
  the background worker periodically reconciles `chrome.storage.local`
  with the cloud backend. Local storage is never bypassed — the cloud is
  a sync target, not the primary read path, so the extension still works
  offline for a signed-in Pro user with stale-but-present local data.
- **Document/resume storage**: for Free tier, resume files are stored as
  encoded blobs in `chrome.storage.local` (subject to its size limits —
  watch for `chrome.storage.local.QUOTA_BYTES`, currently ~10MB unless
  `unlimitedStorage` permission is requested, which needs its own
  justification per CLAUDE.md rule 2). For Pro tier, resume files upload
  to S3 via the FastAPI backend, with only a reference/URL cached
  locally.

## 4. Field-matching engine

Content-script logic that inspects a form's DOM (input labels, `name`/
`id` attributes, `placeholder`, surrounding text) and maps each field to
a semantic type (full name, email, phone, street address, etc.) using an
embedding-similarity approach against a small reference set of known
field-label patterns — not a giant hardcoded regex list, and not a
network call per field (must work fully offline for Free tier). Exact
model/embedding approach is an implementation detail to be finalized in
Phase 2 (see PRD.md) — this document will be updated once that's locked
in.

## 5. Backend (Pro tier only)

- **FastAPI** service, **Postgres** for structured vault data (profiles,
  field values), **S3** (or S3-compatible storage) for uploaded
  documents.
- Backend is only ever reached by the background service worker, never
  directly by the content script or popup — keeps the attack surface for
  a compromised/malicious page limited to the local extension surface.
- Backend API is versioned from day one (`/v1/...`) since this will be
  a long-lived service the extension depends on.

## 6. Authentication

- **Google OAuth via `chrome.identity` API** — the Chrome-native flow,
  not a hand-rolled redirect-based OAuth implementation. This avoids
  needing to embed client secrets in the extension bundle and avoids
  building a custom redirect URI handler.
- Auth token lifecycle is owned entirely by the background service
  worker. Popup and content script never hold or transmit the raw OAuth
  token — they request authenticated actions through the background
  worker, which attaches the token to backend requests itself.

## 7. Security

- **Client-side encryption before any sensitive field leaves the
  browser** for cloud sync — e.g. encrypt profile field values with a
  key derived from the user's own credentials/a locally-held key before
  the ciphertext is sent to the backend, so the backend/DB never sees
  plaintext personal data. Exact key-management scheme (client-held key
  vs. server-assisted) to be finalized in Phase 3 (see PRD.md) — flagged
  here as a decision point, not assumed.
- **No sensitive data in logs, analytics events, or crash reports** —
  ever, in any environment, including local dev builds.
- **Minimum permission manifest** — see CLAUDE.md rule 2.
- Security review happens **after** the core local-only + OAuth flows
  are built and real data flows exist to audit (see PRD.md phase order)
  — not before, and not skipped.

## 8. Open questions (update this file as these resolve)

- Exact field-matching embedding model/approach (Phase 2).
- Exact encryption key-management scheme for cloud sync (Phase 3).
- Whether resume parsing (auto-extracting fields from an uploaded resume
  to pre-fill a profile) is in scope for v1 or a later phase — see
  PRD.md.
