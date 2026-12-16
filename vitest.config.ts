import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // e2e/*.spec.ts and qa/**/*.spec.ts are Playwright tests (their own test() global, run via
    // `npx playwright test`) — vitest's default include glob otherwise
    // matches them too and fails trying to import Playwright's test().
    // Extends (not replaces) vitest's own default exclude list.
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/cypress/**",
      "**/.{idea,git,cache,output,temp}/**",
      "**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build}.config.*",
      "e2e/**",
      "qa/**",
    ],
  },
});
