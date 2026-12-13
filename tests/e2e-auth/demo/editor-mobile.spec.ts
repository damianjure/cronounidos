import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
import { openFirstActivityEditor } from "../../helpers/mobile-editor";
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
    "Dom 18/10 · 10:00–11:05 · 65 min",
  );
  const bar = page.getByRole("region", { name: "Acciones del cronograma" });
  // Nothing to save yet: the save button reads «Guardado ✓».
  for (const name of ["Guardado ✓", "Simular publicación"])
    await expect(bar.getByRole("button", { name, exact: true })).toBeInViewport(
      { ratio: 1 },
    );
  // Compact row: names on the left, the duration as text on the right.
  const first = rows.first();
  const name = await first.locator(".block-select").boundingBox();
  const duration = await first.locator(".duration-field").boundingBox();
  expect(name && duration).toBeTruthy();
  expect(duration!.x).toBeGreaterThanOrEqual(name!.x + name!.width - 1);
  // The duration sits on the first line with the title, not centered on the
  // whole card (DESIGN.md › Editor, fila de actividad, 12/12/2026); time and
  // people align.
  const center = (box: { y: number; height: number }) => box.y + box.height / 2;
  const handle = await first.locator(".drag-handle").boundingBox();
  expect(Math.abs(center(name!) - center(duration!))).toBeLessThanOrEqual(1);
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
  // On mobile, selecting opens the edit sheet; Escape closes it.
  const sheet = page.getByRole("dialog", {
    name: "Editar actividad",
    exact: true,
  });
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
  const end = await page.locator(".editor-metadata").boundingBox();
  const barBox = await bar.boundingBox();
  expect(end && barBox).toBeTruthy();
  expect(end!.y + end!.height).toBeLessThanOrEqual(barBox!.y);
  await bar.locator("summary").click();
  await expect(
    bar.getByRole("button", { name: "Duplicar reunión", exact: true }),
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
  // Fields are edited in a sheet that saves by itself, so the draft is left
  // unsaved by removing the first (empty) activity from it.
  await openFirstActivityEditor(page, true);
  await page.locator('summary[aria-label="Más acciones de actividad"]').click();
  await page
    .getByRole("button", { name: "Eliminar Prueba de sonido", exact: true })
    .click();
  await expect(page.locator(".editor-mobile-heading")).toContainText(
    "Cambios sin guardar",
  );
  await bar.getByRole("button", { name: "Guardar ahora", exact: true }).click();
  await expect(
    bar.getByRole("button", { name: "Guardado ✓", exact: true }),
  ).toBeDisabled();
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
  await expect(
    bar.getByRole("button", { name: "Guardado ✓", exact: true }),
  ).toBeDisabled();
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
  // «Guardar ahora» only matters while there is something to save.
  const save = page.getByRole("button", { name: "Guardado ✓", exact: true });
  await expect(save).toBeVisible();
  await expect(save).toBeDisabled();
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
