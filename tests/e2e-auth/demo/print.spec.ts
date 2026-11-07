import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
test("imprimir: la hoja muestra el cronograma y oculta la interfaz", async ({
  page,
}) => {
  await demoGoto(page, "/demo/cronograma");
  await expect(
    page.getByRole("button", { name: "Imprimir o guardar PDF" }),
  ).toBeVisible();
  const sheet = page.locator(".print-sheet");
  await expect(sheet).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("Cronograma de demostración");
  await expect(sheet).toContainText("Prueba de sonido");
  for (const chrome of [".sidebar", ".topbar", ".bottom-nav"])
    await expect(page.locator(chrome)).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Imprimir o guardar PDF" }),
  ).toBeHidden();
});
