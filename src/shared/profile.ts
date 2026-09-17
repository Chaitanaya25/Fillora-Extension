// Free-tier vault data model — a single profile per CLAUDE.md's tier
// boundary (Free: 1 profile, 1 resume upload, local-only). Multi-profile/
// multi-resume support is Pro-gated and lands in Phase 3.

export interface Address {
  label: string; // e.g. "Home"/"Work" — shown in the Phase 2 address picker at fill time
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface ResumeFile {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  // Base64-encoded file contents. Free tier stores documents as encoded
  // blobs directly in chrome.storage.local per ARCHITECTURE.md §3 (Pro
  // tier uploads to S3 instead — not built yet).
  dataBase64: string;
}

export interface Profile {
  fullName: string;
  email: string;
  phone: string;
  // "one or more addresses" per PRD.md — the popup lets the user manage
  // any number of them and pick which one to use per autofill (Phase 2).
  addresses: Address[];
  resume: ResumeFile | null;
}

export function createEmptyAddress(label = ""): Address {
  return { label, line1: "", line2: "", city: "", state: "", zip: "", country: "" };
}

export function createEmptyProfile(): Profile {
  return {
    fullName: "",
    email: "",
    phone: "",
    addresses: [createEmptyAddress("Home")],
    resume: null,
  };
}
