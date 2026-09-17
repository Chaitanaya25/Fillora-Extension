import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { crx } from "@crxjs/vite-plugin";
import manifest from "./manifest.json" with { type: "json" };

// content.ts isn't registered in manifest.json yet (see ARCHITECTURE.md /
// CLAUDE.md rule 2 — no host permissions until Phase 1 wires a real
// fill-on-command feature), so crxjs won't discover it automatically.
// It's added as an explicit build input purely so it compiles/bundles
// and is ready to be registered once that feature lands.
export default defineConfig({
  plugins: [react(), crx({ manifest })],
  build: {
    rollupOptions: {
      input: {
        content: "src/content/content.ts",
      },
    },
  },
});
