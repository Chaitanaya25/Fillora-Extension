// Background service worker (MV3) — message router + vault storage owner.
// Ephemeral: no in-memory state is kept here, everything is rehydrated
// from chrome.storage on each message (ARCHITECTURE.md §1).

import {
  MessageType,
  type FilloraMessage,
  type AutofillRequestPayload,
  type SaveProfileRequestPayload,
  type FillFieldsRequestPayload,
  type FillFieldsResultPayload,
} from "../shared/messages";
import { getProfile, saveProfile, deleteProfile } from "../shared/storage";

// Built by vite.content.config.ts as a standalone, dependency-free IIFE
// at this fixed filename (see that file for why it's a separate build) —
// injected on demand via chrome.scripting.executeScript. The content
// script has no static manifest registration (see manifest.json
// comment), so this is the only way it ever reaches a page.
const CONTENT_SCRIPT_PATH = "content-script.js";

chrome.runtime.onMessage.addListener((message: FilloraMessage, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true; // keep the message channel open for the async response
});

async function handleMessage(message: FilloraMessage): Promise<FilloraMessage> {
  switch (message.type) {
    case MessageType.GET_PROFILE_REQUEST: {
      const profile = await getProfile();
      return { type: MessageType.GET_PROFILE_RESPONSE, source: "background", payload: { profile } };
    }

    case MessageType.SAVE_PROFILE_REQUEST: {
      const { profile } = message.payload as SaveProfileRequestPayload;
      const result = await saveProfile(profile);
      return {
        type: MessageType.SAVE_PROFILE_RESPONSE,
        source: "background",
        payload: result.ok ? { ok: true } : { ok: false, error: result.error },
      };
    }

    case MessageType.DELETE_PROFILE_REQUEST: {
      await deleteProfile();
      return { type: MessageType.DELETE_PROFILE_RESPONSE, source: "background", payload: { ok: true } };
    }

    case MessageType.AUTOFILL_REQUEST: {
      const payload = await handleAutofillRequest(message.payload as AutofillRequestPayload);
      return { type: MessageType.AUTOFILL_RESULT, source: "background", payload };
    }

    default:
      throw new Error(`Unhandled message type: ${message.type}`);
  }
}

async function handleAutofillRequest(
  { tabId, addressIndex }: AutofillRequestPayload,
): Promise<FillFieldsResultPayload> {
  const emptyResult: FillFieldsResultPayload = {
    ok: false,
    matchedCount: 0,
    filledCount: 0,
    ambiguousCount: 0,
    unmatchedFieldTypes: [],
    resumeFieldFound: false,
    resumeAttached: false,
  };

  const profile = await getProfile();
  if (!profile) {
    return { ...emptyResult, error: "No profile saved yet — create one first." };
  }

  try {
    // activeTab (granted when the user opened the popup) + scripting
    // permission authorize this injection into the current tab only,
    // never on page load and never on tabs the user hasn't interacted
    // with (CLAUDE.md rule 3).
    await chrome.scripting.executeScript({ target: { tabId }, files: [CONTENT_SCRIPT_PATH] });
  } catch {
    return { ...emptyResult, error: "Couldn't access this page (e.g. a chrome:// page or the Chrome Web Store)." };
  }

  const fillRequest: FilloraMessage<FillFieldsRequestPayload> = {
    type: MessageType.FILL_FIELDS_REQUEST,
    source: "background",
    payload: { profile, addressIndex },
  };

  try {
    const response = (await chrome.tabs.sendMessage(tabId, fillRequest)) as FilloraMessage<FillFieldsResultPayload>;
    return response.payload;
  } catch {
    return { ...emptyResult, error: "The page didn't respond to the fill request." };
  }
}
