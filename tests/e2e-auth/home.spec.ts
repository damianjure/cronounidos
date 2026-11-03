import { test, expect, type Page } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
const email = "e2e-admin@cronounidos.invalid";
async function login(page: Page) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}
test("inicio: asignaciones visibles; correo y salida en Más", async ({
  page,
}) => {
  await login(page);
  const assignments = page.getByRole("region", { name: "Tus asignaciones" });
  await expect(assignments).toBeVisible();
  await expect(page.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(
    0,
  );
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await page.goto("/mas");
  await expect(page.getByText(email)).toBeVisible();
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/salida$/);
});
