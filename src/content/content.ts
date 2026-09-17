// Content script — injected on demand via chrome.scripting.executeScript
// from the background worker, only in direct response to the user
// clicking "Autofill this page" in the popup (CLAUDE.md rule 3). Not
// statically registered in manifest.json, so it never runs on page load.

import { MessageType, type FilloraMessage, type FillFieldsRequestPayload } from "../shared/messages";
import { fillFields } from "./fill";

// chrome.scripting.executeScript re-runs this file's top-level code on
// every injection (e.g. clicking "Autofill this page" more than once on
// the same page). The isolated world's globalThis persists across those
// injections, so guard against piling up duplicate listeners.
const globalWithGuard = globalThis as typeof globalThis & { __filloraListenerRegistered?: boolean };

if (!globalWithGuard.__filloraListenerRegistered) {
  globalWithGuard.__filloraListenerRegistered = true;

  chrome.runtime.onMessage.addListener((message: FilloraMessage, _sender, sendResponse) => {
    if (message.type !== MessageType.FILL_FIELDS_REQUEST) return undefined;

    const { profile, addressIndex } = message.payload as FillFieldsRequestPayload;
    const result = fillFields(profile, addressIndex);

    const response: FilloraMessage = {
      type: MessageType.FILL_FIELDS_RESPONSE,
      source: "content",
      payload: result,
    };
    sendResponse(response);
    return true;
  });
}
