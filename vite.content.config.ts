import { defineConfig } from "vite";

// Builds the content script as its own single-entry bundle, completely
// separate from vite.config.ts's popup/background build. Kept separate
// (rather than just setting an IIFE output format inside one shared
// build) because content.ts and background.ts both import runtime values
// from src/shared/messages.ts — in a single Rollup build that shared
// module gets factored into its own chunk, which then has to be
// dynamically import()'d by the injected content script at runtime. That
// import is a page-initiated fetch of an extension resource, so Chrome
// requires it to be declared in manifest.json's web_accessible_resources,
// scoped by origin — which is exactly what broke on file:// pages (and
// is unnecessary exposure on http(s) pages too).
//
// With content.ts as the *only* entry in this build, there's no sibling
// entry to share messages.ts with, so Rollup inlines everything into one
// self-contained file. chrome.scripting.executeScript({ files: [...] })
// injects that file directly — always allowed, no origin check — so no
// web_accessible_resources entry is needed for it at all.
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: false, // don't wipe the popup/background build's output
    lib: {
      entry: "src/content/content.ts",
      formats: ["iife"],
      name: "filloraContentScript",
      fileName: () => "content-script.js",
    },
  },
});
