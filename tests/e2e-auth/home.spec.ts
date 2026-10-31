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
test("inicio: asignaciones primero y cuenta al final; Más permite salir", async ({
  page,
}) => {
  await login(page);
  const assignments = page.getByRole("region", { name: "Tus asignaciones" });
  await expect(assignments).toBeVisible();
  const account = page.getByRole("region", { name: "Tu cuenta" });
  await expect(account).toContainText(email);
  await expect(
    account.getByRole("button", { name: "Cerrar sesión", exact: true }),
  ).toBeVisible();
  // The heading no longer competes with a sign-out action.
  await expect(page.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(
    1,
  );
  const [assignmentsBox, accountBox] = await Promise.all([
    assignments.boundingBox(),
    account.boundingBox(),
  ]);
  expect(assignmentsBox!.y).toBeLessThan(accountBox!.y);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await page.goto("/mas");
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/salida$/);
});
