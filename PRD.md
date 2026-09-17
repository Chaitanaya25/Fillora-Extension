# PRD.md — Fillora Extension

## Problem

Filling out the same personal information repeatedly across job
applications, school forms, government forms, and insurance forms is
slow and error-prone. Fillora Extension lets a user save their
information once into a vault and autofill any form with one click,
including attaching saved documents (e.g. a resume) to file-upload
fields.

## Target user

Anyone who fills out a lot of similar-shaped forms repeatedly — job
seekers (the primary initial use case, matching the website's own
"jobs.company.com/apply" mock), students applying to programs, and
people filling government/insurance paperwork.

## Tier structure (must stay consistent with website Pricing.tsx)

| | Free | Pro |
|---|---|---|
| Profiles | 1 | Multiple |
| Resume/document uploads | 1 | Multiple |
| Storage | Local only | Cloud sync (Google OAuth) |
| Autofills | Unlimited | Unlimited |
| Cross-device access | No | Yes |

## Phase 1 — Local-only MVP (no auth, no cloud)

**Goal: a fully working Free-tier extension with zero backend
dependency.**

- Manifest V3 scaffold: popup, background service worker, content
  script.
- Profile CRUD (create/edit/delete a single profile: name, email,
  phone, one or more addresses, one resume upload) stored in
  `chrome.storage.local`.
- Field-detection content script: identify common form field types on
  the active page.
- One-click autofill: user clicks "Autofill this page" in the popup,
  content script fills detected fields from the active profile.
- Resume/document attach: if the form has a file-upload field, offer to
  attach the saved resume.
- Basic popup UI matching the Fillora brand (see DESIGN.md).

**Exit criteria**: a user can install the extension, create one profile
with a resume, and successfully autofill a real job-application form
end to end, entirely offline.

## Phase 2 — Field-matching quality pass

- Improve field-detection accuracy (embedding-similarity approach — see
  ARCHITECTURE.md §4) beyond Phase 1's simpler heuristic, since this is
  the core value proposition and Phase 1's version may be naive.
- Handle multi-address profiles (home/work/mailing) and let the user
  pick which address maps to an ambiguous "Address" field at fill time.
- Error/edge-case handling: partially-fillable forms, fields the
  extension can't confidently match (leave blank + flag to the user
  rather than guessing wrong).

## Phase 3 — Google OAuth + Pro tier + cloud sync

- `chrome.identity`-based Google sign-in.
- Backend stood up (FastAPI + Postgres + S3), versioned API.
- Multi-profile support unlocked for signed-in Pro users.
- Multi-resume support.
- Client-side encryption for synced data (see ARCHITECTURE.md §7 — key
  management scheme finalized in this phase).
- Upgrade flow: Free user hits the 1-profile/1-resume limit, sees an
  upgrade prompt linking to the website's Pricing page.

## Phase 4 — Polish, security review, store submission

- Full security review of the OAuth + sync + encryption implementation
  (deliberately after real code exists to audit, not before).
- Chrome Web Store listing assets (screenshots, description — no
  fabricated stats or reviews, per CLAUDE.md rule 4).
- Permission-scope audit: confirm `manifest.json` requests nothing
  beyond what's actually used.

## Explicitly out of scope for v1 (flag if requested, don't silently build)

- Firefox/Safari support (Chrome/Edge Manifest V3 only, matching the
  website's own documented V1 scope).
- Resume content parsing/auto-extraction into profile fields (may become
  a later phase — not committed yet).
- Team/organization shared vaults (the website's "Team" pricing tier is
  aspirational for the extension until this is explicitly scoped).
- Browser-native password-manager-style credential autofill (this is a
  personal-info/document vault, not a password manager).

## Success metrics (define honestly, don't fabricate later)

To be defined once Phase 1 ships and real usage data exists — do not
place invented numbers ("10,000+ forms filled") anywhere in marketing
copy or the extension UI before they're real, per CLAUDE.md rule 4 (this
mirrors a rule already enforced on the marketing website).
