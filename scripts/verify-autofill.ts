// Offline verification for Phase 1's field-detection + fill-on-command
// logic against a realistic job-application form fixture. Run with:
//   npx tsx scripts/verify-autofill.ts
// This exercises the exact detectFields()/fillFields() functions the
// content script calls — it does not spin up chrome.* APIs or a real
// popup/background/content message round trip, since that requires an
// actual "Load unpacked" Chrome session (see CLAUDE.md — not something
// this environment can drive). It's a fast, deterministic check of the
// core logic that a real Chrome run then confirms end to end.

import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureHtml = readFileSync(path.join(__dirname, "../test/fixtures/job-application.html"), "utf8");

const dom = new JSDOM(fixtureHtml, { url: "https://example.com/apply" });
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

const { fillFields } = await import("../src/content/fill");

const fakePdfBase64 = Buffer.from("%PDF-1.4 fake resume contents").toString("base64");

const profile = {
  fullName: "Ada Lovelace",
  email: "ada@example.com",
  phone: "555-123-4567",
  addresses: [
    {
      label: "Home",
      line1: "12 Analytical Engine Ave",
      line2: "Suite 2",
      city: "London",
      state: "NY", // deliberately using an option value present in the fixture's <select>
      zip: "10001",
      country: "US",
    },
  ],
  resume: {
    fileName: "ada-resume.pdf",
    mimeType: "application/pdf",
    sizeBytes: 30,
    dataBase64: fakePdfBase64,
  },
};

let result;
try {
  result = fillFields(profile);
} catch (e) {
  console.error("fillFields threw:", e);
  throw e;
}
console.log("fillFields result:", result);

function byId(id: string) {
  return document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
}

const checks: Array<[string, boolean]> = [
  ["fullName filled", byId("full-name").value === "Ada Lovelace"],
  ["email filled", byId("email").value === "ada@example.com"],
  ["phone filled", byId("phone").value === "555-123-4567"],
  ["address line1 filled", byId("address1").value === "12 Analytical Engine Ave"],
  ["address line2 filled", byId("address2").value === "Suite 2"],
  ["city filled", byId("city").value === "London"],
  ["state select filled", byId("state").value === "NY"],
  ["zip filled", byId("zip").value === "10001"],
  ["country select filled", byId("country").value === "US"],
  ["resume attached", (byId("resume") as HTMLInputElement).files?.length === 1],
  [
    "resume filename correct",
    (byId("resume") as HTMLInputElement).files?.[0]?.name === "ada-resume.pdf",
  ],
  ["detectedCount matches fixture field count", result.detectedCount === 10],
  ["filledCount matches detectedCount", result.filledCount === result.detectedCount],
  ["resumeFieldFound", result.resumeFieldFound === true],
  ["resumeAttached", result.resumeAttached === true],
];

let failed = 0;
for (const [label, pass] of checks) {
  console.log(`${pass ? "PASS" : "FAIL"} — ${label}`);
  if (!pass) failed++;
}

if (failed > 0) {
  console.error(`\n${failed} check(s) failed.`);
  process.exit(1);
}
console.log("\nAll checks passed.");
