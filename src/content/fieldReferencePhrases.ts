// The "small reference set of known field-label patterns" ARCHITECTURE.md
// §4 calls for. Each field type maps to a handful of canonical phrases
// covering the common ways real forms word that field — this list is what
// gets scored against a candidate element's label text via cosine
// similarity in fieldDetection.ts. Add phrases here as new real-world
// wordings turn up; don't hardcode per-site special cases.

import type { FieldType } from "../shared/messages";

export const FIELD_REFERENCE_PHRASES: Record<FieldType, string[]> = {
  fullName: [
    "full name",
    "your name",
    "applicant name",
    "applicant's full legal name",
    "full legal name",
    "legal name",
    "policyholder name",
  ],
  firstName: ["first name", "given name", "forename"],
  lastName: ["last name", "surname", "family name"],
  email: [
    "email address",
    "e-mail",
    "email",
    "contact email",
    "your email address",
  ],
  phone: [
    "phone number",
    "telephone number",
    "mobile number",
    "cell phone",
    "daytime phone",
    "contact phone number",
    "phone",
  ],
  addressLine1: [
    "street address",
    "address line 1",
    "mailing address",
    "permanent mailing address",
    "permanent address",
    "home address",
    "address",
  ],
  addressLine2: [
    "address line 2",
    "apartment or suite",
    "apt suite unit",
    "unit number",
    "suite",
  ],
  city: ["city", "town", "city or town"],
  state: ["state", "province", "state or region", "state region"],
  zip: ["zip code", "postal code", "zip or postal code", "postcode"],
  country: ["country", "country of residence", "nation"],
  resume: [
    "resume",
    "cv",
    "curriculum vitae",
    "upload resume",
    "upload your resume",
    "supporting document",
    "upload supporting document",
  ],
};
