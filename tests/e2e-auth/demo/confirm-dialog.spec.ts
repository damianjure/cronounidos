import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
import AxeBuilder from "@axe-core/playwright";
test.beforeEach(async ({ page }) => {
  await demoGoto(page, "/demo/editor");
  await expect(
    page.getByText("Demostración con datos ficticios", { exact: true }),
  ).toBeAttached();
});
test("publicar abre un diálogo propio con acciones explícitas", async ({
  page,
}) => {
  let native = false;
  page.on("dialog", (dialog) => {
    native = true;
    void dialog.dismiss();
  });
  const publish = page.getByRole("button", {
    name: "Simular publicación",
    exact: true,
  });
  await publish.click();
  const dialog = page.getByRole("alertdialog", {
    name: "¿Simular publicación?",
  });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("No se modifican datos reales.");
  const keep = dialog.getByRole("button", {
    name: "Seguir editando",
    exact: true,
  });
  await expect(keep).toBeFocused();
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await keep.click();
  await expect(dialog).toHaveCount(0);
  await expect(publish).toBeFocused();
  await expect(page.getByText("Cambio simulado.")).toHaveCount(0);
  await publish.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Cambio simulado.")).toHaveCount(0);
  await publish.click();
  await dialog
    .getByRole("button", { name: "Simular publicación", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Cambio simulado.").first()).toBeAttached();
  expect(native).toBe(false);
});
