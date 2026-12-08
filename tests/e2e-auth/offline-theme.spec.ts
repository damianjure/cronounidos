import { test, expect } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
import { demoGoto } from "../helpers/demo-login";
const prefix = process.env.E2E_OFFLINE_PREFIX || "";
for (const [preference, system, dark] of [
  ["dark", "light", true],
  ["light", "dark", false],
  ["system", "dark", true],
  ["system", "light", false],
] as const) {
  test(`offline appearance: ${preference}, system ${system}`, async ({
    page,
    context,
  }, info) => {
    await page.emulateMedia({ colorScheme: system });
    // The theme selector lives in «Mi cuenta» (sheet «Este dispositivo»), which needs a session.
    await demoGoto(page, `${prefix}/cuenta`);
    await page.getByRole("button", { name: /Este dispositivo/ }).click();
    await page
      .getByRole("dialog")
      .getByLabel("Tema", { exact: true })
      .selectOption(preference);
    const background = await page.evaluate(
      () => getComputedStyle(document.body).backgroundColor,
    );
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    try {
      // An uncached navigation exercises the worker fallback, not a direct HTML visit.
      await page.goto(`${prefix}/offline-theme-check`);
      await expect(
        page.getByRole("heading", { name: "Estás sin conexión" }),
      ).toBeVisible();
      if (dark) await expect(page.locator("html")).toHaveClass(/dark/);
      else await expect(page.locator("html")).not.toHaveClass(/dark/);
      await expect
        .poll(() =>
          page.evaluate(() => getComputedStyle(document.body).backgroundColor),
        )
        .toBe(background);
      expect(
        await page.evaluate(() => getComputedStyle(document.body).fontSize),
      ).toBe("16px");
      // Empty either way: no snapshot yet, or a synced snapshot with no assignments.
      await expect(page.locator("#offline-data")).toContainText(
        /No hay datos guardados|No tenés asignaciones guardadas/,
      );
      const retry = page.getByRole("link", { name: "Volver a intentar" });
      expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const audit = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      expect(audit.violations).toEqual([]);
      await page.screenshot({
        path: info.outputPath("offline.png"),
        fullPage: true,
      });
    } finally {
      await context.setOffline(false);
    }
  });
}
