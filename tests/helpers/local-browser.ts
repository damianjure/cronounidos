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

// Two races follow every full-page load, both invisible to the load event:
// - Next streams Suspense content (loading.tsx) into a hidden `div#S:n` that
//   React removes a few hundred ms later. Until then every element exists twice
//   in the DOM, so strict locators intermittently resolve to two nodes.
// - The loading skeleton (aria-busy) has no controls, so a hydration check alone
//   passes vacuously while it is still on screen and fills land on nodes that
//   are replaced afterwards.
// - Controls are server-rendered before React attaches its handlers, so an
//   early click is silently lost.
// Full-page navigations (goto and reload) wait for all three.
export const test = cdpTest.extend({
  page: async ({ page }, runTest) => {
    const settle = () =>
      page
        .waitForFunction(
          () =>
            !document.querySelector("div[hidden][id^='S:']") &&
            !document.querySelector("#contenido [aria-busy='true']") &&
            [
              ...document.querySelectorAll(
                "#contenido button, #contenido input:not([type=hidden]), #contenido select, #contenido textarea",
              ),
            ].every((el) =>
              Object.keys(el).some((key) => key.startsWith("__reactProps$")),
            ),
          undefined,
          { timeout: 10_000 },
        )
        .catch(() => {});
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<typeof goto>) => {
      const response = await goto(...args);
      await settle();
      return response;
    };
    const reload = page.reload.bind(page);
    page.reload = async (...args: Parameters<typeof reload>) => {
      const response = await reload(...args);
      await settle();
      return response;
    };
    await runTest(page);
  },
});
