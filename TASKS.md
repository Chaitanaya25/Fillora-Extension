# TASKS.md — Fillora Extension

Status legend: `[ ]` not started · `[~]` in progress · `[x]` done

## Phase 0 — Repo setup

- [ ] Initialize new repo (separate from the marketing website repo)
- [ ] Manifest V3 scaffold (`manifest.json`, popup/background/content
      script entry points)
- [ ] TypeScript + build tooling (Vite or esbuild-based MV3 build setup)
- [ ] Copy this project's CLAUDE.md / ARCHITECTURE.md / PRD.md /
      DESIGN.md into the repo root
- [ ] Basic CI: typecheck + lint on push

## Phase 1 — Local-only MVP

- [ ] Define `FilloraMessage` type contract (shared across popup/
      background/content — see ARCHITECTURE.md §2)
- [ ] `chrome.storage.local` read/write layer for profile data
- [ ] Profile CRUD UI (single profile: name, email, phone, address(es),
      resume upload)
- [ ] Content script: basic field-detection (name/id/label/placeholder
      heuristics)
- [ ] Content script: fill-on-command (only via explicit message, never
      autonomous)
- [ ] Popup: "Autofill this page" primary action, wired end to end
- [ ] Resume attach-to-file-input flow
- [ ] Popup UI styled per DESIGN.md (brand tokens, no icon library)
- [ ] Manual end-to-end test: real job-application form, offline

## Phase 2 — Field-matching quality

- [ ] Replace/augment heuristic field detection with embedding-
      similarity matching (finalize approach, update ARCHITECTURE.md §4)
- [ ] Multi-address support within a single profile + disambiguation UI
      at fill time
- [ ] Graceful handling of unmatched fields (flag, don't guess)
- [ ] Expand manual test coverage across form types (school, government,
      insurance samples)

## Phase 3 — OAuth + Pro tier + cloud sync

- [ ] `chrome.identity` Google OAuth flow
- [ ] Backend scaffold: FastAPI + Postgres + S3, versioned API (`/v1`)
- [ ] Background worker: token lifecycle + sync coordinator
- [ ] Multi-profile support (Pro-gated)
- [ ] Multi-resume support (Pro-gated)
- [ ] Client-side encryption for synced fields — finalize key-management
      scheme, update ARCHITECTURE.md §7
- [ ] Free-tier limit UI (lock state + upgrade link to website Pricing)
- [ ] Offline-with-stale-cache behavior for signed-in Pro users

## Phase 4 — Security review + store submission

- [ ] Full security review of OAuth + sync + encryption implementation
- [ ] Permission-scope audit against actual `manifest.json` usage
- [ ] Chrome Web Store listing assets (real screenshots, honest
      description — no fabricated stats)
- [ ] Store submission + review process

## Backlog / not yet scoped

- Resume content auto-parsing into profile fields
- Firefox/Safari support
- Team/shared vaults
