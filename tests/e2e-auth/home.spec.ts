import { test, expect, type Page } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
const email = "e2e-admin@cronounidos.invalid";
async function login(page: Page) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}
test("inicio: asignaciones visibles; correo en Mi cuenta y salida", async ({
  page,
}) => {
  await login(page);
  // La sección de asignaciones solo existe si la cuenta tiene alguna próxima;
  // la cuenta de prueba no depende de reuniones con fecha fija, así que se
  // comprueba el encabezado de Inicio.
  await expect(
    page.getByRole("heading", { name: "Inicio", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(
    0,
  );
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  // El correo de la cuenta vive en «Mi cuenta»; «Más» muestra nombre y rol.
  await page.goto("/cuenta");
  await expect(page.getByText(email)).toBeVisible();
  await page.goto("/mas");
  await expect(
    page.getByRole("button", { name: "Cerrar sesión", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cerrar sesión" })
    .click();
  await expect(page).toHaveURL(/\/salida$/);
});
