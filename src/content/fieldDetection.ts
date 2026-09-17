// Field detection via character-trigram cosine similarity against a
// curated reference-phrase list (fieldReferencePhrases.ts) — see
// ARCHITECTURE.md §4 for why this approach was chosen. Autocomplete
// attributes are still checked first as an instant, maximally-reliable
// signal (browsers standardize those tokens themselves) — no need to run
// them through similarity scoring.

import type { FieldType } from "../shared/messages";
import { FIELD_REFERENCE_PHRASES } from "./fieldReferencePhrases";
import { cosineSimilarity, vectorize } from "./textSimilarity";

export type FillableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export type FieldStatus = "confident" | "ambiguous";

export interface DetectedField {
  element: FillableElement;
  type: FieldType;
  confidence: number;
  status: FieldStatus;
}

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

// A field type is assigned once its best-matching reference phrase scores
// at or above this; below CANDIDATE_THRESHOLD it's not treated as one of
// our fields at all (e.g. "Desired salary" shouldn't be flagged on every
// job application). Calibrated against the three test fixtures in
// test/fixtures/ — see scripts/verify-autofill.ts's printed per-field-type
// scores for the numbers that drove these values.
export const FILL_THRESHOLD = 0.45;
export const CANDIDATE_THRESHOLD = 0.2;

// A high top score alone isn't enough — "Contact Info" scored email:0.546
// (above FILL_THRESHOLD) with phone right behind it at 0.441, a genuine
// tie that shouldn't be guessed either way. MARGIN_THRESHOLD requires the
// winner to clear the runner-up by this much to count as "confident";
// otherwise it's ambiguous regardless of the raw top score. But a pure
// margin check misfires the other way on e.g. "E-mail Address" (scores
// email:0.882, but addressLine1:0.737 rides along because the label
// literally contains the word "address") — 0.882 is trustworthy on its
// own regardless of an incidental runner-up, so HIGH_CONFIDENCE skips the
// margin check entirely once the top score clears it.
export const MARGIN_THRESHOLD = 0.15;
export const HIGH_CONFIDENCE = 0.7;

// Character-trigram similarity can't reliably tell "line 1" from "line 2"
// apart — they differ by a single digit, which barely moves a trigram
// vector for an otherwise-identical phrase (found via calibration: job-
// application.html's "address2" and insurance-form.html's "street-2"
// both scored addressLine1 higher than addressLine2). Both types are
// treated as one family for scoring/margin purposes, then a literal
// ordinal hint in the raw signal picks the specific line.
const ADDRESS_LINE_TYPES: readonly FieldType[] = ["addressLine1", "addressLine2"];
const LINE2_HINT = /\bline\s*2\b|\bapt\b|\bapartment\b|\bsuite\b|\bunit\b|\baddress\s*2\b|\baddr\s*2\b/;
const LINE1_HINT = /\bline\s*1\b|\baddress\s*1\b|\baddr\s*1\b/;

const REFERENCE_VECTORS: Array<{ type: FieldType; vector: ReturnType<typeof vectorize> }> = Object.entries(
  FIELD_REFERENCE_PHRASES,
).flatMap(([type, phrases]) => phrases.map((phrase) => ({ type: type as FieldType, vector: vectorize(phrase) })));

/** Best similarity score per field type for a piece of signal text — exposed for diagnostics (scripts/verify-autofill.ts prints this so an ambiguous-tier failure is diagnosable instead of a black box). */
export function scoreFieldTypes(signal: string): Record<FieldType, number> {
  const signalVector = vectorize(signal);
  const scores = {} as Record<FieldType, number>;
  for (const { type, vector } of REFERENCE_VECTORS) {
    const score = cosineSimilarity(signalVector, vector);
    if (score > (scores[type] ?? 0)) scores[type] = score;
  }
  return scores;
}

// See HIGH_CONFIDENCE's comment above for why a strong absolute score
// bypasses the margin check.
function isConfident(score: number, margin: number): boolean {
  if (score >= HIGH_CONFIDENCE) return true;
  return score >= FILL_THRESHOLD && margin >= MARGIN_THRESHOLD;
}

function rankedMatches(scores: Record<FieldType, number>): Array<{ type: FieldType; score: number }> {
  return (Object.entries(scores) as Array<[FieldType, number]>)
    .map(([type, score]) => ({ type, score }))
    .sort((a, b) => b.score - a.score);
}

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

export function signalFor(el: FillableElement): string {
  const parts = [
    labelTextFor(el),
    el.getAttribute("aria-label") ?? "",
    el.getAttribute("placeholder") ?? "",
    el.getAttribute("name") ?? "",
    el.getAttribute("id") ?? "",
  ];
  return parts.join(" ").toLowerCase().trim();
}

function classify(el: FillableElement): { type: FieldType; confidence: number; status: FieldStatus } | null {
  const autocomplete = (el.getAttribute("autocomplete") ?? "").toLowerCase().trim();
  if (autocomplete in AUTOCOMPLETE_MAP) {
    return { type: AUTOCOMPLETE_MAP[autocomplete], confidence: 1, status: "confident" };
  }

  const signal = signalFor(el);
  if (!signal) return null;

  const scores = scoreFieldTypes(signal);
  const ranked = rankedMatches(scores);
  const top = ranked[0];
  if (!top || top.score < CANDIDATE_THRESHOLD) return null;

  if (ADDRESS_LINE_TYPES.includes(top.type)) {
    const familyScore = Math.max(scores.addressLine1 ?? 0, scores.addressLine2 ?? 0);
    const bestOther = ranked.find((r) => !ADDRESS_LINE_TYPES.includes(r.type));
    const margin = familyScore - (bestOther?.score ?? 0);
    const resolvedType: FieldType = LINE2_HINT.test(signal)
      ? "addressLine2"
      : LINE1_HINT.test(signal)
        ? "addressLine1"
        : (scores.addressLine1 ?? 0) >= (scores.addressLine2 ?? 0)
          ? "addressLine1"
          : "addressLine2";

    return {
      type: resolvedType,
      confidence: familyScore,
      status: isConfident(familyScore, margin) ? "confident" : "ambiguous",
    };
  }

  const runnerUp = ranked.find((r) => r.type !== top.type);
  const margin = top.score - (runnerUp?.score ?? 0);

  return {
    type: top.type,
    confidence: top.score,
    status: isConfident(top.score, margin) ? "confident" : "ambiguous",
  };
}

export function detectFields(root: ParentNode = document): DetectedField[] {
  const candidates = root.querySelectorAll<FillableElement>("input, textarea, select");
  const detected: DetectedField[] = [];

  for (const el of Array.from(candidates)) {
    if (el instanceof HTMLInputElement && el.type === "file") {
      detected.push({ element: el, type: "resume", confidence: 1, status: "confident" });
      continue;
    }
    if (el instanceof HTMLInputElement && ["hidden", "submit", "button", "checkbox", "radio"].includes(el.type)) {
      continue;
    }
    const classified = classify(el);
    if (classified) detected.push({ element: el, ...classified });
  }

  return detected;
}
