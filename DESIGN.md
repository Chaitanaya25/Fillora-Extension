# DESIGN.md — Fillora Extension (condensed)

This inherits its brand identity from the Fillora marketing website's own
DESIGN.md — colors, fonts, and the flat hand-drawn sticker aesthetic are
the same. This file only covers what's specific to a small popup-UI
surface, not a full multi-section site.

## Inherited tokens (match the website exactly — do not redefine)

- **Colors**: dark navy background (`#1a0b2e`), lime accent
  (`#cdfa74`), violet accent (`#c7a7fd`), orange/red accents for
  status/alert states, near-black ink text (`#060410`), off-white text
  (`#ece3fd`).
- **Display font**: Archivo Black (bold, condensed, uppercase headers).
- **Hand-accent font**: Playfair Display italic (sparingly — small
  taglines only, not body copy).
- **Body font**: Inter.
- **Visual language**: thick dark outlines, solid flat fills, no
  gradients, rounded-pill/rounded-rectangle shapes with an offset
  drop-shadow (`shadow-[Xpx_Ypx_0_0_var(--color)]` style), no icon
  library — hand-drawn custom icons only.

## Popup-specific constraints

- **Fixed small viewport**: Chrome extension popups are typically
  constrained to roughly 360–400px wide, up to ~600px tall before
  scrolling — design every screen to work within that budget. No
  hover-dependent interactions that don't have a touch/click equivalent.
- **No heavy animation.** A popup is opened and closed in seconds —
  skip GSAP/scroll-triggered choreography entirely here. Simple CSS
  transitions (fade, slide) on state changes (profile expand/collapse,
  tier-lock indicators) are enough.
- **Tier-lock affordance**: when a Free-tier user hits a limit (e.g.
  trying to add a 2nd profile), show a clearly-lime-colored "locked" 🔒
  state with a short explanation and an upgrade link — never silently
  disable the button with no explanation.

## Core screens

1. **Main popup (vault view)**: search bar, profile card(s), primary
   "Autofill this page" CTA (large, lime, always visible/pinned within
   the popup).
2. **Profile detail/edit**: name, email, phone, address(es), resume
   upload slot.
3. **Settings**: tier status, Google sign-in/account, sync status
   (Pro only), link to the website for billing/upgrade.
4. **Empty/onboarding state**: first-run experience prompting the user
   to create their first profile — no fabricated "welcome" stats or
   testimonials, per CLAUDE.md rule 4.

## Icon needs (custom-drawn, no library — see CLAUDE.md rule 5)

Profile/person, checkmark (already exists on website, reuse the same
SVG), document/resume, lock (tier-gating), address/location pin,
search, settings gear, sync/refresh, Google "G" mark (only exception —
Google's own official mark is required for OAuth branding compliance,
not a stylistic icon).
