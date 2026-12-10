import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
import { defineConfig, devices } from "@playwright/test";

// Browser smoke over the QA seed dataset (remotesea-api/test/seed).
// Preconditions (not started by this config):
//   - remotesea-api running against the isolated seed DB (SEED_API_URL)
//   - remotesea-web dev server pointed at that API (E2E_BASE_URL)
//   - SEED_TEST_PASSWORD in env (from the gitignored .env.seed.local)
export default defineConfig({
  testDir: ".",
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  reporter: [
    ["list"],
    ["json", { outputFile: path.join(here, "results", "seed-smoke.json") }],
  ],
  timeout: 45_000,
  outputDir: path.join(here, "results", "artifacts"),
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5660",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
});
