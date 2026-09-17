// Wire-contract envelope for popup <-> background <-> content messaging.
// See ARCHITECTURE.md §2 — this file is the single source of truth for
// message `type`s; add new ones here, don't invent shapes locally.

import type { Profile } from "./profile";

export interface FilloraMessage<T = unknown> {
  type: MessageType;
  payload: T;
  source: "popup" | "background" | "content";
}

export const MessageType = {
  // popup -> background: vault CRUD (background owns the "current truth"
  // of vault state per ARCHITECTURE.md §1 — popup never touches
  // chrome.storage directly).
  GET_PROFILE_REQUEST: "GET_PROFILE_REQUEST",
  SAVE_PROFILE_REQUEST: "SAVE_PROFILE_REQUEST",
  DELETE_PROFILE_REQUEST: "DELETE_PROFILE_REQUEST",

  // background -> popup: CRUD responses
  GET_PROFILE_RESPONSE: "GET_PROFILE_RESPONSE",
  SAVE_PROFILE_RESPONSE: "SAVE_PROFILE_RESPONSE",
  DELETE_PROFILE_RESPONSE: "DELETE_PROFILE_RESPONSE",

  // popup -> background: user clicked "Autofill this page" for the active
  // tab — the only trigger that may ever lead to a fill (CLAUDE.md rule 3).
  AUTOFILL_REQUEST: "AUTOFILL_REQUEST",

  // background -> content: fires only in direct response to
  // AUTOFILL_REQUEST above. Content script detects fields and fills them
  // from the given profile — never autonomous, never on page load.
  FILL_FIELDS_REQUEST: "FILL_FIELDS_REQUEST",

  // content -> background -> popup: fill outcome
  FILL_FIELDS_RESPONSE: "FILL_FIELDS_RESPONSE",
  AUTOFILL_RESULT: "AUTOFILL_RESULT",
} as const;

export type MessageType = (typeof MessageType)[keyof typeof MessageType];

export interface GetProfileResponsePayload {
  profile: Profile | null;
}

export interface SaveProfileRequestPayload {
  profile: Profile;
}

export interface SaveProfileResponsePayload {
  ok: boolean;
  error?: string;
}

export interface DeleteProfileResponsePayload {
  ok: boolean;
}

export interface AutofillRequestPayload {
  tabId: number;
  addressIndex: number;
}

export interface FillFieldsRequestPayload {
  profile: Profile;
  addressIndex: number;
}

export type FieldType =
  | "fullName"
  | "firstName"
  | "lastName"
  | "email"
  | "phone"
  | "addressLine1"
  | "addressLine2"
  | "city"
  | "state"
  | "zip"
  | "country"
  | "resume";

export interface FillFieldsResultPayload {
  ok: boolean;
  error?: string;
  // Fields the engine confidently identified (>= FILL_THRESHOLD, see
  // fieldDetection.ts), whether or not they ended up filled.
  matchedCount: number;
  filledCount: number;
  // Fields the engine saw but wasn't confident enough about to fill —
  // flagged on the page, never guessed (CANDIDATE_THRESHOLD..FILL_THRESHOLD).
  ambiguousCount: number;
  // Of the confidently-matched fields, the types that ended up unfilled
  // (no profile value, or a <select> with no matching option) — also
  // flagged on the page.
  unmatchedFieldTypes: FieldType[];
  resumeFieldFound: boolean;
  resumeAttached: boolean;
}
