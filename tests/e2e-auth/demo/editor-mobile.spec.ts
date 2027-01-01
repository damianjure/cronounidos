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
test("mobile: actividades en la primera pantalla y acciones arriba", async ({
  page,
}, info) => {
  test.skip(
    !info.project.name.startsWith("mobile"),
    "Layout específico mobile.",
  );
  const rows = page.locator(".editor-timeline .editor-block");
  // What is missing opens by itself above the activities, up to five rows
  // (DESIGN-PANTALLAS.md › «Faltan N cosas»); folded, the first activity fits.
  const missing = page.locator("details").filter({
    has: page.locator("summary", { hasText: "Faltan 4 responsables" }),
  });
  await expect(missing).toHaveAttribute("open", "");
  // On a phone each text of its heading takes one line, the note under the title.
  const [title, note] = await missing
    .locator("summary > :is(strong, .muted)")
    .evaluateAll((texts) =>
      texts.map((text) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        const lines = [...range.getClientRects()].map((r) => Math.round(r.top));
        return { lines: new Set(lines).size, top: Math.min(...lines) };
      }),
    );
  expect(title.lines).toBe(1);
  expect(note.lines).toBe(1);
  expect(note.top).toBeGreaterThan(title.top);
  await missing.locator("summary").click();
  await expect(rows.first()).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".editor-heading")).toHaveCount(0);
  await expect(page.locator(".editor-mobile-heading")).toContainText(
    "Dom 18/10 · 10:00–11:05",
  );
  const bar = page.getByRole("region", { name: "Acciones del programa" });
  // Nothing to save yet: the save button reads «Guardado ✓».
  const heading = page.locator(".editor-mobile-heading");
  await expect(
    bar.getByRole("button", { name: "Simular publicación", exact: true }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    heading.getByRole("button", { name: "Guardado ✓", exact: true }),
  ).toBeInViewport({ ratio: 1 });
  // The row (21-tinta.css): time and duration on top, the name, who is in
  // charge, all from the same edge; «Mover» at the end.
  const first = rows.first();
  const box = async (selector: string) =>
    (await first.locator(selector).boundingBox())!;
  const center = (area: { y: number; height: number }) =>
    area.y + area.height / 2;
  const time = await box(".planned-time");
  const duration = await box(".duration-field");
  const name = await box(".block-select");
  const meta = await box(".block-meta");
  const handle = await box(".drag-handle");
  // The texts share a line; the duration's touch area only grows above it.
  const [timeText, durationText] = await first.evaluate((row) =>
    [".planned-time", ".duration-field"].map((selector) => {
      const range = document.createRange();
      range.selectNodeContents(row.querySelector(selector)!);
      const { top, height } = range.getBoundingClientRect();
      return top + height / 2;
    }),
  );
  expect(Math.abs(timeText - durationText)).toBeLessThanOrEqual(1);
  expect(duration.x).toBeGreaterThanOrEqual(time.x + time.width);
  expect(center(name)).toBeGreaterThan(time.y + time.height);
  expect(center(meta)).toBeGreaterThan(center(name));
  for (const area of [duration, name, meta])
    expect(handle.x).toBeGreaterThanOrEqual(area.x + area.width - 1);
  const textStarts = await first.evaluate((row) =>
    [".planned-time", ".block-select", ".block-meta-line"].map((selector) => {
      // The text itself: «Elegir» is a button whose touch area sticks out 8px.
      const text = document
        .createTreeWalker(row.querySelector(selector)!, NodeFilter.SHOW_TEXT)
        .nextNode()!;
      const range = document.createRange();
      range.selectNodeContents(text);
      return range.getBoundingClientRect().x;
    }),
  );
  expect(Math.max(...textStarts) - Math.min(...textStarts)).toBeLessThanOrEqual(
    1,
  );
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
    "Finalización prevista 11:05 · 1 h 5 min",
  );
  // Meeting data goes above the activities and the demo notice below them.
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
  expect(after).toEqual([false, true]);
  await page.evaluate(() => scrollTo(0, 0));
  await bar.locator("summary").click();
  await expect(
    bar.getByRole("button", { name: "Duplicar reunión", exact: true }),
  ).toBeInViewport();
});
test("mobile: el encabezado conserva publicación confirmada y rollback", async ({
  page,
}, info) => {
  test.skip(
    !info.project.name.startsWith("mobile"),
    "Layout específico mobile.",
  );
  const bar = page.getByRole("region", { name: "Acciones del programa" });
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
  const heading = page.locator(".editor-mobile-heading");
  await heading
    .getByRole("button", { name: "Guardar ahora", exact: true })
    .click();
  await expect(
    heading.getByRole("button", { name: "Guardado ✓", exact: true }),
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
    heading.getByRole("button", { name: "Guardado ✓", exact: true }),
  ).toBeDisabled();
});
test("desktop conserva barra superior y resumen", async ({ page }, info) => {
  test.skip(
    !info.project.name.startsWith("desktop"),
    "Layout específico desktop.",
  );
  await expect(page.locator(".editor-metadata")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Acciones del programa" }),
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
      page.getByRole("region", { name: "Acciones del programa" }),
    ).toBeVisible();
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  }
});
