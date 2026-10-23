import { defineConfig } from "@playwright/test";
import base from "./playwright.authenticated.config";

export default defineConfig({
  ...base,
  testDir: "tests/latency",
  timeout: 300_000,
  reporter: [["list"]],
  projects: [base.projects![0]],
});
