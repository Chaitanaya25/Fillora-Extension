// Simple DOM-heuristic field detection (name/id/label/placeholder/
// autocomplete matching). Intentionally simpler than Phase 2's planned
// embedding-similarity approach — see ARCHITECTURE.md §4. Don't extend
// this with a bigger model here; that's the Phase 2 task.

import type { FieldType } from "../shared/messages";

export type FillableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export interface DetectedField {
  element: FillableElement;
  type: FieldType;
}

// Checked in order; autocomplete tokens are the strongest signal browsers
// themselves standardize on, so they're tried first.
const AUTOCOMPLETE_MAP: Record<string, FieldType> = {
  name: "fullName",
  "given-name": "firstName",
  "family-name": "lastName",
  email: "email",
  tel: "phone",
  "address-line1": "addressLine1",
  "address-line2": "addressLine2",
  "address-level2": "city",
  "address-level1": "state",
  "postal-code": "zip",
  country: "country",
  "country-name": "country",
};

// Order matters: more specific patterns (e.g. "address line 2") must be
// checked before their more general counterparts (e.g. "address").
const KEYWORD_RULES: Array<{ type: FieldType; pattern: RegExp }> = [
  { type: "email", pattern: /e-?mail/ },
  { type: "phone", pattern: /phone|mobile|cell|telephone/ },
  { type: "firstName", pattern: /first\s*name|given\s*name|fname\b/ },
  { type: "lastName", pattern: /last\s*name|surname|family\s*name|lname\b/ },
  { type: "addressLine2", pattern: /address\s*(line\s*)?2|apt|suite|unit\b/ },
  { type: "addressLine1", pattern: /address\s*(line\s*)?1|street|address\b/ },
  { type: "city", pattern: /\bcity\b|\btown\b/ },
  { type: "state", pattern: /\bstate\b|\bprovince\b/ },
  { type: "zip", pattern: /\bzip\b|postal\s*code/ },
  { type: "country", pattern: /\bcountry\b/ },
  { type: "fullName", pattern: /full\s*name|your\s*name|^name$/ },
];

function labelTextFor(el: FillableElement): string {
  if (el.id) {
    const escaped = CSS.escape(el.id);
    const byFor = document.querySelector(`label[for="${escaped}"]`);
    if (byFor?.textContent) return byFor.textContent;
  }
  const wrapping = el.closest("label");
  if (wrapping?.textContent) return wrapping.textContent;
  return "";
}

function signalFor(el: FillableElement): string {
  const parts = [
    el.getAttribute("autocomplete") ?? "",
    labelTextFor(el),
    el.getAttribute("aria-label") ?? "",
    el.getAttribute("placeholder") ?? "",
    el.getAttribute("name") ?? "",
    el.getAttribute("id") ?? "",
  ];
  return parts.join(" ").toLowerCase().trim();
}

function classify(el: FillableElement): FieldType | null {
  const autocomplete = (el.getAttribute("autocomplete") ?? "").toLowerCase().trim();
  if (autocomplete in AUTOCOMPLETE_MAP) {
    return AUTOCOMPLETE_MAP[autocomplete];
  }

  const signal = signalFor(el);
  if (!signal) return null;

  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(signal)) return rule.type;
  }
  return null;
}

export function detectFields(root: ParentNode = document): DetectedField[] {
  const candidates = root.querySelectorAll<FillableElement>("input, textarea, select");
  const detected: DetectedField[] = [];

  for (const el of Array.from(candidates)) {
    if (el instanceof HTMLInputElement && el.type === "file") {
      detected.push({ element: el, type: "resume" });
      continue;
    }
    if (el instanceof HTMLInputElement && ["hidden", "submit", "button", "checkbox", "radio"].includes(el.type)) {
      continue;
    }
    const type = classify(el);
    if (type) detected.push({ element: el, type });
  }

  return detected;
}
