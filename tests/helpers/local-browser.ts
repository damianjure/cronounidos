import { test as base } from "@playwright/test";
import { localCdpEndpoint } from "../../scripts/lib/local-cdp.mjs";
export * from "@playwright/test";
const endpoint = localCdpEndpoint(process.env.PLAYWRIGHT_CDP_URL);
const cdpTest = endpoint
  ? base.extend({
      // Optional, explicit attachment to an owner-opened, isolated Chrome profile.
      // Default CI/native launch behavior remains unchanged.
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

// Next streams Suspense content (loading.tsx) into a hidden `div#S:n` and React
// removes it a few hundred ms after the load event. Until then every element of
// the page exists twice in the DOM, so strict locators intermittently resolve
// to two nodes. Full-page navigations wait for that cleanup.
export const test = cdpTest.extend({
  page: async ({ page }, runTest) => {
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<typeof goto>) => {
      const response = await goto(...args);
      await page
        .waitForFunction(
          () => !document.querySelector("div[hidden][id^='S:']"),
          undefined,
          { timeout: 10_000 },
        )
        .catch(() => {});
      return response;
    };
    await runTest(page);
  },
});
