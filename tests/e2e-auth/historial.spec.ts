import { test, expect, type Page } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";

// V2 E21 T2: el historial de acciones se lee desde Administración, se filtra y
// es solo de consulta (sin ningún control para borrar).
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

test("historial: se lee, se filtra y no ofrece borrar", async ({ page }) => {
  await login(page);
  await page.goto("/administracion/historial");
  await expect(
    page.getByRole("heading", { name: "Historial", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Secciones de administración" }),
  ).toBeVisible();
  // un error de lectura nunca se disfraza de «vacío»
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  // La explicación vive en el pliegue «Cómo funciona», cerrado al entrar.
  const help = page.getByRole("main").locator("details.page-help");
  await help.getByText("Cómo funciona").click();
  await expect(help.getByText("solo de consulta")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /borrar|eliminar/i }),
  ).toHaveCount(0);

  // un período sin acciones lo dice con todas las letras
  // Las fechas viven en la hoja «Fechas» del filtro, no en la página.
  await page.getByRole("button", { name: "Fechas", exact: true }).click();
  const dates = page.getByRole("dialog", { name: "Fechas", exact: true });
  await dates.getByLabel("Desde").fill("2099-01-01");
  await dates.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/desde=2099-01-01/);
  // Scoped to main: during the filter navigation a hidden copy of the page can
  // linger outside it for a moment.
  await expect(
    page
      .getByRole("main")
      .getByText("No hay acciones registradas con esos filtros"),
  ).toBeVisible();

  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
});
