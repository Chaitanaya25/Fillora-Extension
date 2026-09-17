// Fill-on-command logic. Only ever invoked from content.ts's message
// handler in direct response to an explicit user-triggered
// FILL_FIELDS_REQUEST (CLAUDE.md rule 3) — never called on page load.

import type { Profile } from "../shared/profile";
import type { FieldType, FillFieldsResultPayload } from "../shared/messages";
import { detectFields, type DetectedField, type FillableElement } from "./fieldDetection";

function valueFor(type: FieldType, profile: Profile): string | null {
  const address = profile.addresses[0];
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

export function fillFields(profile: Profile): FillFieldsResultPayload {
  const detected: DetectedField[] = detectFields(document);

  let filledCount = 0;
  const unmatchedFieldTypes: FieldType[] = [];
  let resumeFieldFound = false;
  let resumeAttached = false;

  for (const { element, type } of detected) {
    if (type === "resume") {
      resumeFieldFound = true;
      if (attachResume(element as HTMLInputElement, profile)) {
        resumeAttached = true;
        filledCount++;
      } else {
        unmatchedFieldTypes.push(type);
      }
      continue;
    }

    const value = valueFor(type, profile);
    if (!value) {
      unmatchedFieldTypes.push(type);
      continue;
    }

    const filled = fillOne(element, value);
    if (filled) {
      filledCount++;
    } else {
      unmatchedFieldTypes.push(type);
    }
  }

  return {
    ok: true,
    detectedCount: detected.length,
    filledCount,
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
