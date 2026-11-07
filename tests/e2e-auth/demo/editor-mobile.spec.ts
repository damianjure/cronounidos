import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
import AxeBuilder from "@axe-core/playwright";
test.beforeEach(async ({ page }) => {
  await demoGoto(page, "/demo/editor");
  await expect(
    page.getByText("Demostración con datos ficticios", { exact: true }),
  ).toBeAttached();
});
test("mobile: actividades en la primera pantalla y acciones fijas", async ({
  page,
}, info) => {
  test.skip(
    !info.project.name.startsWith("mobile"),
    "Layout específico mobile.",
  );
  const rows = page.locator(".editor-timeline .editor-block");
  await expect(rows.first()).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".editor-heading")).toHaveCount(0);
  await expect(page.locator(".editor-mobile-heading")).toContainText(
    "18/10/2026 · 10:00–11:05 · 65 min",
  );
  const bar = page.getByRole("region", { name: "Acciones del cronograma" });
  for (const name of ["Guardar borrador", "Simular publicación"])
    await expect(bar.getByRole("button", { name, exact: true })).toBeInViewport(
      { ratio: 1 },
    );
  // Compact row: names on the left, duration stays editable on the right.
  const first = rows.first();
  const name = await first.locator(".block-select").boundingBox();
  const duration = await first
    .getByLabel("Duración de Prueba de sonido, minutos", { exact: true })
    .boundingBox();
  expect(name && duration).toBeTruthy();
  expect(duration!.x).toBeGreaterThanOrEqual(name!.x + name!.width - 1);
  // Handle and duration share the row's vertical center; time and people align.
  const center = (box: { y: number; height: number }) => box.y + box.height / 2;
  const handle = await first.locator(".drag-handle").boundingBox();
  expect(Math.abs(center(handle!) - center(duration!))).toBeLessThanOrEqual(1);
  const time = await first.locator(".planned-time").boundingBox();
  const meta = await first.locator(".block-meta").boundingBox();
  const textStarts = await first.evaluate((row) =>
    [".planned-time", ".block-meta-line"].map((selector) => {
      const range = document.createRange();
      range.selectNodeContents(row.querySelector(selector)!);
      return range.getBoundingClientRect().x;
    }),
  );
  expect(Math.abs(textStarts[0] - textStarts[1])).toBeLessThanOrEqual(1);
  expect(meta!.x - (handle!.x + handle!.width)).toBeGreaterThanOrEqual(4);
  expect(name!.x - (time!.x + time!.width)).toBeGreaterThanOrEqual(4);
  // The bar's backing runs to the screen edge, so nothing shows beneath it.
  const screenEdge = await page.evaluate(() => {
    const hit = document.elementFromPoint(20, innerHeight - 1);
    return !!hit?.closest(".editor-actionbar, .bottom-nav");
  });
  expect(screenEdge).toBe(true);
  // Tapping the secondary line selects the activity like its name does.
  const second = rows.nth(1);
  await second.locator(".block-meta").click();
  await expect(second.locator(".block-select")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // On mobile, selecting opens the read-only sheet; Escape closes it.
  const sheet = page.getByRole("dialog", { name: "Alabanza y Adoración" });
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".editor-end-forecast")).toHaveText(
    "Finalización prevista 11:05 · 65 min",
  );
  // Demo notice and meeting data move below the activities, in DOM order.
  const after = await page.evaluate(() => {
    const timeline = document.querySelector(".editor-timeline")!;
    return [".editor-metadata", ".editor-demo-notice"].map(
      (selector) =>
        !!(
          timeline.compareDocumentPosition(document.querySelector(selector)!) &
          Node.DOCUMENT_POSITION_FOLLOWING
        ),
    );
  });
  expect(after).toEqual([true, true]);
  // The fixed bar never covers content: the page end scrolls clear of it.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const end = await page.locator(".duplicate-panel").boundingBox();
  const barBox = await bar.boundingBox();
  expect(end && barBox).toBeTruthy();
  expect(end!.y + end!.height).toBeLessThanOrEqual(barBox!.y);
  await bar.locator("summary").click();
  await expect(
    bar.getByRole("link", { name: "Opciones para duplicar", exact: true }),
  ).toBeInViewport();
});
test("mobile: barra de acciones conserva publicación confirmada y rollback", async ({
  page,
}, info) => {
  test.skip(
    !info.project.name.startsWith("mobile"),
    "Layout específico mobile.",
  );
  const bar = page.getByRole("region", { name: "Acciones del cronograma" });
  const duration = page.getByLabel("Duración de Prueba de sonido, minutos", {
    exact: true,
  });
  await duration.fill("12");
  await expect(page.locator(".editor-mobile-heading")).toContainText(
    "Cambios sin guardar",
  );
  await bar
    .getByRole("button", { name: "Guardar borrador", exact: true })
    .click();
  await expect(page.locator(".editor-mobile-heading")).toContainText(
    "Guardado ✓",
  );
  await bar
    .getByRole("button", { name: "Simular publicación", exact: true })
    .click();
  const confirmation = page.getByRole("alertdialog", {
    name: "¿Simular publicación?",
  });
  await confirmation
    .getByRole("button", { name: "Seguir editando", exact: true })
    .click();
  await expect(confirmation).toHaveCount(0);
  await expect(page.locator(".editor-mobile-heading")).toContainText(
    "Guardado ✓",
  );
});
test("desktop conserva barra superior y resumen", async ({ page }, info) => {
  test.skip(
    !info.project.name.startsWith("desktop"),
    "Layout específico desktop.",
  );
  await expect(page.locator(".editor-metadata")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Acciones del cronograma" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Guardar borrador", exact: true }),
  ).toBeVisible();
});
test("editor mobile sin violaciones axe en claro y oscuro", async ({
  page,
}, info) => {
  test.skip(
    !info.project.name.startsWith("mobile"),
    "Layout específico mobile.",
  );
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.reload();
    await expect(
      page.getByRole("region", { name: "Acciones del cronograma" }),
    ).toBeVisible();
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  }
});
