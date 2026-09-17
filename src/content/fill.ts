// Fill-on-command logic. Only ever invoked from content.ts's message
// handler in direct response to an explicit user-triggered
// FILL_FIELDS_REQUEST (CLAUDE.md rule 3) — never called on page load.

import type { Profile } from "../shared/profile";
import type { FieldType, FillFieldsResultPayload } from "../shared/messages";
import { detectFields, type DetectedField, type FillableElement } from "./fieldDetection";

function valueFor(type: FieldType, address: Profile["addresses"][number], profile: Profile): string | null {
  const [firstName, ...rest] = profile.fullName.trim().split(/\s+/).filter(Boolean);
  const lastName = rest.join(" ");

  switch (type) {
    case "fullName":
      return profile.fullName || null;
    case "firstName":
      return firstName || null;
    case "lastName":
      return lastName || null;
    case "email":
      return profile.email || null;
    case "phone":
      return profile.phone || null;
    case "addressLine1":
      return address?.line1 || null;
    case "addressLine2":
      return address?.line2 || null;
    case "city":
      return address?.city || null;
    case "state":
      return address?.state || null;
    case "zip":
      return address?.zip || null;
    case "country":
      return address?.country || null;
    case "resume":
      return null; // handled separately via file attach
  }
}

// Sets the value using the element's native prototype setter (not the
// possibly-overridden instance property) so frameworks that hook the
// setter (e.g. React-controlled inputs) still observe the change once
// the input/change events fire below.
function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  descriptor?.set?.call(el, value);
}

function fillTextLike(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  setNativeValue(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function fillSelect(el: HTMLSelectElement, value: string): boolean {
  const normalized = value.trim().toLowerCase();
  const options = Array.from(el.options);
  const match = options.find(
    (o) => o.value.trim().toLowerCase() === normalized || o.text.trim().toLowerCase() === normalized,
  );
  if (!match) return false;
  el.value = match.value;
  el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function base64ToFile(resume: NonNullable<Profile["resume"]>): File {
  const binary = atob(resume.dataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], resume.fileName, { type: resume.mimeType });
}

function attachResume(input: HTMLInputElement, profile: Profile): boolean {
  if (!profile.resume) return false;
  const file = base64ToFile(profile.resume);
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(file);
  input.files = dataTransfer.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

// `element.dataset.filloraStatus` reads/writes the `data-fillora-status`
// attribute — used as-is (not derived) so the camelCase-to-kebab-case
// mapping the DOM does automatically doesn't need reimplementing here.
const FLAG_SELECTOR = "[data-fillora-status]";

// Visible marker for a field left blank — either the engine wasn't
// confident what it was ("ambiguous"), or it knew but couldn't fill it
// ("unmatched": no profile value, or a <select> with no matching option).
// Applied directly via inline style rather than an injected stylesheet,
// so it can't collide with the host page's own CSS.
function flagField(element: FillableElement, reason: "ambiguous" | "unmatched"): void {
  element.style.outline = "2px dashed #ff6b57"; // DESIGN.md alert color
  element.style.outlineOffset = "2px";
  element.title =
    reason === "ambiguous"
      ? "Fillora wasn't confident what this field is — please fill it in manually."
      : "Fillora recognized this field but couldn't fill it — please check it.";
  element.dataset.filloraStatus = reason;
}

// Clears marks left by a previous autofill click on the same page (the
// content script can be injected more than once per page load).
function clearPreviousFlags(root: ParentNode): void {
  const marked = root.querySelectorAll<FillableElement>(FLAG_SELECTOR);
  for (const el of Array.from(marked)) {
    el.style.outline = "";
    el.style.outlineOffset = "";
    el.title = "";
    delete el.dataset.filloraStatus;
  }
}

export function fillFields(profile: Profile, addressIndex: number): FillFieldsResultPayload {
  clearPreviousFlags(document);
  const detected: DetectedField[] = detectFields(document);
  const address = profile.addresses[addressIndex] ?? profile.addresses[0];

  let matchedCount = 0;
  let filledCount = 0;
  let ambiguousCount = 0;
  const unmatchedFieldTypes: FieldType[] = [];
  let resumeFieldFound = false;
  let resumeAttached = false;

  for (const { element, type, status } of detected) {
    if (status === "ambiguous") {
      ambiguousCount++;
      flagField(element, "ambiguous");
      continue;
    }

    matchedCount++;

    if (type === "resume") {
      resumeFieldFound = true;
      if (attachResume(element as HTMLInputElement, profile)) {
        resumeAttached = true;
        filledCount++;
      } else {
        unmatchedFieldTypes.push(type);
        flagField(element, "unmatched");
      }
      continue;
    }

    const value = valueFor(type, address, profile);
    if (!value) {
      unmatchedFieldTypes.push(type);
      flagField(element, "unmatched");
      continue;
    }

    const filled = fillOne(element, value);
    if (filled) {
      filledCount++;
    } else {
      unmatchedFieldTypes.push(type);
      flagField(element, "unmatched");
    }
  }

  return {
    ok: true,
    matchedCount,
    filledCount,
    ambiguousCount,
    unmatchedFieldTypes,
    resumeFieldFound,
    resumeAttached,
  };
}

function fillOne(element: FillableElement, value: string): boolean {
  if (element instanceof HTMLSelectElement) {
    return fillSelect(element, value);
  }
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    fillTextLike(element, value);
    return true;
  }
  return false;
}
