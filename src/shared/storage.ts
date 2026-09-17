// chrome.storage.local read/write layer for the Free-tier vault.
// Local storage is the source of truth for Free tier (ARCHITECTURE.md §3).
// Only the background service worker calls this module directly — popup
// and content script go through background via messages.ts.

import type { Profile } from "./profile";

const STORAGE_KEY = "filloraProfile";

// chrome.storage.local's default quota is ~10MB (chrome.storage.local
// .QUOTA_BYTES) without the `unlimitedStorage` permission. A single
// resume stored as base64 (~33% larger than the raw file) plus the rest
// of the profile fields needs headroom under that ceiling. Typical resume
// PDFs (100KB-2MB) land well under this even after base64 encoding, so
// Phase 1 does not request `unlimitedStorage` — this constant exists so
// the UI can warn before a save would exceed it, rather than requesting
// the extra permission speculatively (CLAUDE.md rule 2).
export const STORAGE_QUOTA_BYTES = chrome.storage.local.QUOTA_BYTES ?? 10_485_760;
// Leave headroom for the key name + JSON structure overhead.
export const MAX_PROFILE_BYTES = Math.floor(STORAGE_QUOTA_BYTES * 0.9);

export function estimateProfileBytes(profile: Profile): number {
  return new Blob([JSON.stringify(profile)]).size;
}

export async function getProfile(): Promise<Profile | null> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const profile = result[STORAGE_KEY];
  return (profile as Profile | undefined) ?? null;
}

export async function saveProfile(
  profile: Profile,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const bytes = estimateProfileBytes(profile);
  if (bytes > MAX_PROFILE_BYTES) {
    return {
      ok: false,
      error: `Profile is too large to save (${Math.round(bytes / 1024)}KB). Try a smaller resume file.`,
    };
  }
  await chrome.storage.local.set({ [STORAGE_KEY]: profile });
  return { ok: true };
}

export async function deleteProfile(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEY);
}
