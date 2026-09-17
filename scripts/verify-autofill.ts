// Offline verification for Phase 2's trigram-similarity field detection +
// fill-on-command logic, against three differently-worded real-world form
// fixtures (test/fixtures/). Run with:
//   npx tsx scripts/verify-autofill.ts
// This exercises the exact detectFields()/fillFields() functions the
// content script calls — it does not spin up chrome.* APIs or a real
// popup/background/content message round trip, since that needs an
// actual "Load unpacked" Chrome session this environment can't drive.

import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import type { Profile } from "../src/shared/profile";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function setupDom(fixtureFile: string): void {
  const html = readFileSync(path.join(__dirname, "../test/fixtures", fixtureFile), "utf8");
  const dom = new JSDOM(html, { url: "https://example.com/form" });

  // @ts-expect-error -- assigning jsdom globals for the browser-only modules under test
  global.window = dom.window;
  global.document = dom.window.document;
  global.HTMLInputElement = dom.window.HTMLInputElement;
  global.HTMLTextAreaElement = dom.window.HTMLTextAreaElement;
  global.HTMLSelectElement = dom.window.HTMLSelectElement;
  // jsdom doesn't implement CSS.escape (real Chrome does) — polyfill just
  // enough for this offline check.
  // @ts-expect-error -- minimal CSS.escape polyfill for jsdom
  global.CSS = { escape: (s: string) => s.replace(/([^\w-])/g, "\\$1") };
  global.Event = dom.window.Event;
  global.File = dom.window.File;
  // Node has a native global atob (since v16) — jsdom's own atob delegates
  // to it, so no assignment is needed here (and overriding it would create
  // infinite recursion through jsdom's delegation).

  // jsdom doesn't implement DataTransfer or a settable HTMLInputElement.files
  // (both are real-Chrome-only) — polyfill just enough of each for this
  // offline check to exercise the same code path fill.ts uses in production.
  class TestDataTransfer {
    private _files: File[] = [];
    items = {
      add: (file: File) => {
        this._files.push(file);
      },
    };
    get files(): FileList {
      const list = this._files.slice();
      return Object.assign(list, { item: (i: number) => list[i] ?? null }) as unknown as FileList;
    }
  }
  // @ts-expect-error -- minimal DataTransfer polyfill for jsdom
  global.DataTransfer = TestDataTransfer;

  const filesStore = new WeakMap<Element, FileList>();
  Object.defineProperty(dom.window.HTMLInputElement.prototype, "files", {
    configurable: true,
    get(this: Element) {
      return filesStore.get(this) ?? Object.assign([], { item: () => null });
    },
    set(this: Element, value: FileList) {
      filesStore.set(this, value);
    },
  });
}

const { fillFields } = await import("../src/content/fill");
const { scoreFieldTypes, FILL_THRESHOLD, CANDIDATE_THRESHOLD, signalFor } = await import(
  "../src/content/fieldDetection"
);

function byId(id: string) {
  return document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
}

function makeProfile(): Profile {
  return {
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    phone: "555-123-4567",
    addresses: [
      {
        label: "Home",
        line1: "12 Analytical Engine Ave",
        line2: "Suite 2",
        city: "London",
        state: "NY", // matches an option value present in every fixture's <select>
        zip: "10001",
        country: "US",
      },
    ],
    resume: {
      fileName: "ada-resume.pdf",
      mimeType: "application/pdf",
      sizeBytes: 30,
      dataBase64: Buffer.from("%PDF-1.4 fake resume contents").toString("base64"),
    },
  };
}

interface FixtureSpec {
  name: string;
  file: string;
  expectedValues: Record<string, string>; // elementId -> expected filled value
  fileInputId?: string;
  mustStayEmpty: string[]; // elementId — out-of-schema or deliberately-tricky fields
  trickyFieldId?: string; // printed in full score-breakdown detail + asserted ambiguous
  expectFlagged?: string[]; // elementIds that must carry data-fillora-status (visual highlight applied)
  expectIgnored?: string[]; // elementIds that must NOT carry data-fillora-status (irrelevant, not flagged)
}

const fixtures: FixtureSpec[] = [
  {
    name: "job-application.html (job application)",
    file: "job-application.html",
    expectedValues: {
      "full-name": "Ada Lovelace",
      email: "ada@example.com",
      phone: "555-123-4567",
      address1: "12 Analytical Engine Ave",
      address2: "Suite 2",
      city: "London",
      state: "NY",
      zip: "10001",
      country: "US",
    },
    fileInputId: "resume",
    mustStayEmpty: [],
  },
  {
    name: "school-registration.html (school/government-style)",
    file: "school-registration.html",
    expectedValues: {
      "legal-name": "Ada Lovelace",
      "contact-email": "ada@example.com",
      "contact-phone": "555-123-4567",
      "mailing-address": "12 Analytical Engine Ave",
      "apt-unit": "Suite 2",
      "city-town": "London",
      "state-region": "NY",
      "postal-zip": "10001",
      "residence-country": "US",
    },
    mustStayEmpty: ["dob", "guardian-name"],
    expectFlagged: ["guardian-name"], // ambiguous (shares "name" wording) — flagged, not guessed
    expectIgnored: ["dob"], // below CANDIDATE_THRESHOLD entirely — not one of our fields, no highlight noise
  },
  {
    name: "insurance-form.html (insurance-style)",
    file: "insurance-form.html",
    expectedValues: {
      "policyholder-name": "Ada Lovelace",
      "email-address": "ada@example.com",
      "daytime-phone": "555-123-4567",
      "street-1": "12 Analytical Engine Ave",
      "street-2": "Suite 2",
      "claim-city": "London",
      "claim-state": "NY",
      "claim-zip": "10001",
      "claim-country": "US",
    },
    fileInputId: "supporting-doc",
    mustStayEmpty: ["policy-number", "contact-info"],
    trickyFieldId: "contact-info",
    expectFlagged: ["policy-number", "contact-info"],
  },
];

let totalFailed = 0;

for (const fixture of fixtures) {
  console.log(`\n=== ${fixture.name} ===`);
  setupDom(fixture.file);

  const profile = makeProfile();
  const result = fillFields(profile, 0);
  console.log("fillFields result:", result);

  const checks: Array<[string, boolean]> = [];

  for (const [id, expected] of Object.entries(fixture.expectedValues)) {
    checks.push([`${id} filled correctly`, byId(id).value === expected]);
  }

  for (const id of fixture.mustStayEmpty) {
    const el = byId(id);
    checks.push([`${id} left empty (not guessed)`, !el.value]);
  }

  for (const id of fixture.expectFlagged ?? []) {
    const el = byId(id) as HTMLElement;
    checks.push([`${id} visually flagged (data-fillora-status set)`, Boolean(el.dataset.filloraStatus)]);
  }

  for (const id of fixture.expectIgnored ?? []) {
    const el = byId(id) as HTMLElement;
    checks.push([`${id} not flagged (irrelevant field, no highlight noise)`, !el.dataset.filloraStatus]);
  }

  if (fixture.fileInputId) {
    const fileInput = byId(fixture.fileInputId) as HTMLInputElement;
    checks.push([`${fixture.fileInputId} resume attached`, fileInput.files?.length === 1]);
  }

  const expectedFillableCount = Object.keys(fixture.expectedValues).length + (fixture.fileInputId ? 1 : 0);
  const accuracyPct = Math.round((result.filledCount / expectedFillableCount) * 100);
  console.log(`Match accuracy: ${result.filledCount}/${expectedFillableCount} (${accuracyPct}%)`);

  if (fixture.trickyFieldId) {
    const el = byId(fixture.trickyFieldId);
    const signal = signalFor(el as unknown as HTMLInputElement);
    const scores = scoreFieldTypes(signal);
    const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    console.log(
      `Tricky field "#${fixture.trickyFieldId}" signal="${signal}" scores:`,
      sorted.map(([type, score]) => `${type}: ${score.toFixed(3)}`).join(", "),
      `(FILL_THRESHOLD=${FILL_THRESHOLD}, CANDIDATE_THRESHOLD=${CANDIDATE_THRESHOLD})`,
    );
    checks.push([
      `#${fixture.trickyFieldId} flagged ambiguous (not confidently guessed)`,
      el.dataset.filloraStatus === "ambiguous",
    ]);
  }

  let failed = 0;
  for (const [label, pass] of checks) {
    console.log(`${pass ? "PASS" : "FAIL"} — ${label}`);
    if (!pass) failed++;
  }
  totalFailed += failed;
}

if (totalFailed > 0) {
  console.error(`\n${totalFailed} check(s) failed across ${fixtures.length} fixture(s).`);
  process.exit(1);
}
console.log(`\nAll checks passed across ${fixtures.length} fixtures.`);
