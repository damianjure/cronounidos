import { test, expect, type Page } from "../helpers/local-browser";

// T1: «Eliminar tipo» pregunta primero; el sí del diálogo manda confirmed=1 y el
// servidor borra. Una petición sin ese campo (sin JavaScript) es rechazada.
async function login(page: Page) {
  await page.goto("/ingresar");
  await page
    .getByLabel("Correo electrónico", { exact: true })
    .fill("e2e-admin@cronounidos.invalid");
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}
const row = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(name) });
async function createType(page: Page, name: string) {
  await page.goto("/cronograma/catalogos?vista=tipos");
  await row(page, "Nuevo tipo de actividad").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Nombre del tipo").fill(name);
  await sheet.getByRole("button", { name: "Crear tipo", exact: true }).click();
  await expect(page.getByText("Cambio guardado.")).toBeVisible();
}
test("el sí del diálogo borra el tipo; sin confirmed=1 el servidor no borra", async ({
  page,
}, info) => {
  await login(page);
  const keep = `Tipo conservar ${info.project.name}-${Date.now()}`;
  const gone = `Tipo borrar ${info.project.name}-${Date.now()}`;
  await createType(page, keep);
  await createType(page, gone);

  // Sin el campo (como un envío sin JavaScript): rechazado y el tipo sigue.
  await page.goto("/cronograma/catalogos?vista=tipos");
  await row(page, keep).click();
  // Se quita el campo del formulario: aunque se acepte el diálogo, el envío
  // llega sin confirmed=1, igual que sin JavaScript.
  await page
    .getByRole("button", { name: "Eliminar tipo", exact: true })
    .evaluate((button) => {
      const form = (button as HTMLButtonElement).form!;
      form.querySelector('input[name="confirmed"]')!.remove();
    });
  await page
    .getByRole("button", { name: "Eliminar tipo", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Eliminar tipo", exact: true })
    .click();
  await expect(page.locator(".notice.error")).toContainText(
    "Confirmá la eliminación para continuar.",
  );
  // El aviso de error vuelve a la pestaña de reuniones (el redirect no arrastra
  // `vista=tipos`), así que se vuelve a los tipos para ver que siguen ahí.
  await page.goto("/cronograma/catalogos?vista=tipos");
  await expect(page.getByText(keep).first()).toBeVisible();

  // Con el diálogo: «Sí» manda confirmed=1 y se elimina.
  await page.goto("/cronograma/catalogos?vista=tipos");
  await row(page, gone).click();
  await page
    .getByRole("button", { name: "Eliminar tipo", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Eliminar tipo", exact: true })
    .click();
  await expect(page.getByText("Cambio guardado.")).toBeVisible();
  await expect(page.getByText(gone)).toHaveCount(0);
  await expect(page.getByText(keep).first()).toBeVisible();
});

test("COMP-6: el menú ⋯ cierra con Escape y al tocar fuera", async ({
  page,
}) => {
  await login(page);
  await page.goto("/cronograma");
  const menu = page.locator("details.overflow-menu").first();
  await menu.locator("summary").click();
  await expect(menu).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await menu.locator("summary").click();
  await expect(menu).toHaveAttribute("open", "");
  await page.getByRole("heading", { level: 1 }).click();
  await expect(menu).not.toHaveAttribute("open", "");
});
