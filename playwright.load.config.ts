import { defineConfig, devices } from "@playwright/test";

// Conflict UI checks for scripts/load. The app must already run locally
// (`next start`) against the local Supabase stack; see scripts/load/README.md.
const baseURL = process.env.APP_URL ?? "http://127.0.0.1:3103";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(baseURL))
  throw new Error("APP_URL debe ser una app local.");

export default defineConfig({
  testDir: "tests/load",
  timeout: 90_000,
  workers: 1,
  reporter: [["list"]],
  outputDir: process.env.E2E_OUTPUT_DIR || "/tmp/crono-load-ui-results",
  use: {
    baseURL,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    },
  },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
});
