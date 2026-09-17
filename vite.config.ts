import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { crx } from "@crxjs/vite-plugin";
import manifest from "./manifest.json" with { type: "json" };

// content.ts is built by a separate Vite config (vite.content.config.ts)
// as a standalone, dependency-free bundle — see that file for why. It's
// not an input here, so this build only ever produces the popup and
// background bundles crxjs manages from manifest.json.
export default defineConfig({
  plugins: [react(), crx({ manifest })],
});
