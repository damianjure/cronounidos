import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
import { focusMove } from "../../helpers/mobile-editor";
test.beforeEach(async ({ page }) => {
  await demoGoto(page, "/demo/editor");
  await expect(
    page.getByText("Demostración con datos ficticios", { exact: true }),
  ).toBeAttached();
});
const rows = (page: import("@playwright/test").Page) =>
  page.locator(".editor-timeline .editor-block");
test("guardar muestra un aviso temporal, no un bloque fijo", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Guardar ahora", exact: true })
    .click();
  const toast = page.locator("[data-sonner-toast]").filter({
    hasText: "Cambio simulado. No se guardaron datos reales.",
  });
  await expect(toast).toBeVisible();
  await expect(page.locator("p.notice[role=status]")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Guardar ahora", exact: true })
    .click();
  await expect(toast).toHaveCount(1);
});
test("mover ofrece deshacer y restaura el orden guardado", async ({ page }) => {
  await expect(rows(page).first()).toContainText("Prueba de sonido");
  await focusMove(page, "Mover Prueba de sonido abajo");
  await expect(rows(page).first()).toContainText("Alabanza y Adoración");
  await page
    .locator("[data-sonner-toast]")
    .getByRole("button", { name: "Deshacer", exact: true })
    .click();
  await expect(rows(page).first()).toContainText("Prueba de sonido");
  await expect(rows(page).first().locator(".planned-time")).toContainText(
    "10:00",
  );
});
test("eliminar actividad no pregunta: avisa y permite deshacer", async ({
  page,
}, info) => {
  test.skip(
    !info.project.name.startsWith("desktop"),
    "El detalle lateral con Eliminar es el flujo desktop.",
  );
  let native = false;
  page.on("dialog", (dialog) => {
    native = true;
    void dialog.dismiss();
  });
  await expect(rows(page)).toHaveCount(4);
  await page.locator(".block-select").first().click();
  await page.getByRole("button", { name: "Más acciones de actividad" }).click();
  await page
    .getByRole("button", { name: "Eliminar Prueba de sonido", exact: true })
    .click();
  await expect(rows(page)).toHaveCount(3);
  const toast = page
    .locator("[data-sonner-toast]")
    .filter({ hasText: "Prueba de sonido se quitó del borrador." });
  await expect(toast).toBeVisible();
  await toast.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(rows(page)).toHaveCount(4);
  await expect(rows(page).first()).toContainText("Prueba de sonido");
  expect(native).toBe(false);
});
