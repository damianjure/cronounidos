import { test as base } from "@playwright/test";
import { localCdpEndpoint } from "../../scripts/lib/local-cdp.mjs";
export * from "@playwright/test";
const endpoint = localCdpEndpoint(process.env.PLAYWRIGHT_CDP_URL);
// Optional, explicit attachment to an owner-opened, isolated Chrome profile.
// Default CI/native launch behavior remains unchanged.
export const test = endpoint
  ? base.extend({
      browser: [
        async ({ playwright, browserName }, runTests) => {
          if (browserName !== "chromium")
            throw new Error("CDP local requiere Chromium.");
          const browser = await playwright.chromium.connectOverCDP(endpoint, {
            timeout: 10000,
          });
          try {
            await runTests(browser);
          } finally {
            await browser.close();
          }
        },
        { scope: "worker" },
      ],
    })
  : base;
