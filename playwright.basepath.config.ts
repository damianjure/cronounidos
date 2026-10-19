import { defineConfig } from "@playwright/test";
import authenticated from "./playwright.authenticated.config";
export default defineConfig({
  ...authenticated,
  testDir: "tests/e2e-basepath",
  use: { ...authenticated.use, baseURL: "http://127.0.0.1:3102" },
  webServer: {
    command: "npm run start -- --port 3102",
    url: "http://127.0.0.1:3102/crono",
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_BASE_PATH: "/crono",
      NEXT_PUBLIC_SUPABASE_URL: process.env.E2E_SUPABASE_URL!,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.E2E_PUBLISHABLE_KEY!,
      APP_URL: "http://127.0.0.1:3102/crono",
    },
  },
});
