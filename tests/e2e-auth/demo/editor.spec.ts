import {
  focusMove,
  openFirstActivityEditor,
  openMobileEdit,
  finishMobileEdit,
  privateNote,
} from "../../helpers/mobile-editor";
import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
import AxeBuilder from "@axe-core/playwright";
test.beforeEach(async ({ page }) => {
  await demoGoto(page, "/demo/editor");
  await expect(
    page.getByText("Demostración con datos ficticios", { exact: true }),
  ).toBeVisible();
});
test("the whole name opens the activity; the duration keeps 44px above it", async ({
  page,
}) => {
  const rows = page.locator(".editor-timeline .editor-block");
  await expect(rows.first()).toContainText("Prueba de sonido");
  const answers = await rows.evaluateAll((items) =>
    items.flatMap((row) => {
      const duration = row.querySelector("button.duration-field");
      const name = row.querySelector(".block-name-line strong");
      if (!duration || !name) return [];
      row.scrollIntoView({ block: "center" });
      const button = duration.getBoundingClientRect();
      const x = button.left + button.width / 2;
      const at = (y: number) =>
        document.elementFromPoint(x, y)?.closest("button");
      let height = 0;
      for (let y = button.top + 0.5; y < button.bottom; y++)
        if (at(y) === duration) height++;
      const top = name.getBoundingClientRect().top;
      return [
        { nameTop: at(top + 1)?.className, durationHeight: Math.round(height) },
      ];
    }),
  );
  expect(answers.length).toBeGreaterThan(1);
  for (const answer of answers)
    expect(answer).toEqual({ nameTop: "block-select", durationHeight: 44 });
});
test("reordenar con botones recalcula y rollback restaura orden previo", async ({
  page,
}) => {
  const items = page.locator(".editor-timeline .editor-block");
  await expect(items.first()).toContainText("Prueba de sonido");
  await focusMove(page, "Mover Prueba de sonido abajo");
  await expect(items.first()).toContainText("Alabanza y Adoración");
  await expect(items.first()).toContainText("10:00");
  await page
    .getByLabel("Simular fallo al guardar para probar rollback")
    .check();
  await focusMove(page, "Mover Alabanza y Adoración abajo");
  await expect(page.locator(".notice.error[role=alert]")).toContainText(
    "Fallo simulado",
  );
  await expect(items.first()).toContainText("Alabanza y Adoración");
});
test("duración recalcula hora siguiente y, si el guardado falla, conserva lo escrito", async ({
  page,
}, info) => {
  const mobile = info.project.name.startsWith("mobile");
  // The row shows the time as text; it is edited in the detail (desktop) or in
  // the «Editar actividad» sheet (mobile), saved with «Guardar ahora» or
  // «Guardar actividad».
  const duration = page.getByLabel("Duración (minutos)", { exact: true });
  const save = mobile
    ? page.getByRole("button", { name: "Guardar actividad", exact: true })
    : page.getByRole("button", { name: "Guardar ahora", exact: true });
  await openFirstActivityEditor(page, mobile);
  await duration.fill("15");
  if (mobile) await finishMobileEdit(page);
  else await save.click();
  await expect(
    page.locator(".editor-block").nth(1).locator(".planned-time"),
  ).toContainText("10:15");
  await page
    .getByLabel("Simular fallo al guardar para probar rollback")
    .check();
  await openFirstActivityEditor(page, mobile);
  await duration.fill("20");
  await save.click();
  // A failed manual save keeps what was typed (EDIT-3) and says so inline.
  const alert = mobile
    ? page
        .getByRole("dialog", { name: "Editar actividad", exact: true })
        .getByRole("alert")
    : page.locator(".notice.error[role=alert]");
  await expect(alert).toContainText("Fallo simulado");
  await expect(duration).toHaveValue("20");
});
test("drag por teclado mantiene alternativa accesible", async ({ page }) => {
  const handle = page.getByRole("button", {
    name: "Arrastrar Prueba de sonido",
    exact: true,
  });
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(handle).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  const target = page.locator(".editor-block").nth(1);
  const targetKey = await target.getAttribute("data-drag-key");
  await expect(page.locator(".editor-timeline")).toHaveAttribute(
    "data-drag-over",
    targetKey!,
  );
  await page.keyboard.press("Space");
  await expect(page.locator(".editor-block").first()).toContainText(
    "Alabanza y Adoración",
  );
});
test("duplicar no copia notas si la casilla está desmarcada", async ({
  page,
}) => {
  await openMobileEdit(page);
  await (await privateNote(page)).fill("Nota privada ficticia");
  await finishMobileEdit(page);
  // The menu is an icon on mobile and a labelled button on desktop.
  await page.locator('summary[aria-label="Más acciones"]').click();
  await page
    .getByRole("button", { name: "Duplicar reunión", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Duplicar reunión" })
    .getByRole("button", { name: "Duplicar", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openMobileEdit(page);
  await expect(
    page.getByRole("button", { name: "+ Nota para Coordinación", exact: true }),
  ).toBeVisible();
});
test("editor no desborda y tiene controles etiquetados", async ({
  page,
}, testInfo) => {
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.screenshot({
    path: testInfo.outputPath("editor.png"),
    fullPage: true,
  });
});

test("drag físico con mouse o dedo cambia el orden", async ({
  page,
}, testInfo) => {
  const source = page.getByRole("button", {
    name: "Arrastrar Prueba de sonido",
    exact: true,
  });
  const target = page.locator(".editor-block").nth(1);
  await target.scrollIntoViewIfNeeded();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  expect(from && to).toBeTruthy();
  const x = from!.x + from!.width / 2;
  const y = from!.y + from!.height / 2;
  const endX = to!.x + to!.width / 2;
  const endY = to!.y + to!.height / 2;
  if (testInfo.project.name.startsWith("desktop")) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(endX, endY, { steps: 15 });
    await page.mouse.up();
  } else {
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    // The touch sensor starts after a short distance on the handle, no wait.
    for (let step = 1; step <= 12; step++) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y + ((endY - y) * step) / 12 }],
      });
    }
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await session.detach();
  }
  await expect(page.locator(".editor-block").first()).toContainText(
    "Alabanza y Adoración",
  );
  await expect(
    page.locator(".editor-block").first().locator(".planned-time"),
  ).toContainText("10:00");
});
