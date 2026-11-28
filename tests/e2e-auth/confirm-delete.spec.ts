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
async function createType(page: Page, name: string) {
  await page.goto("/cronograma/catalogos?vista=tipos");
  await page.locator("summary", { hasText: "Crear tipo de actividad" }).click();
  await page.getByLabel("Nombre del tipo").first().fill(name);
  await page.getByRole("button", { name: "Crear tipo", exact: true }).click();
  await expect(page.getByText(name).first()).toBeVisible();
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
  const item = page.locator("li.catalog-item", { hasText: keep });
  await item.locator(`summary[aria-label="Más acciones de ${keep}"]`).click();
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
  const target = page.locator("li.catalog-item", { hasText: gone });
  await target.locator(`summary[aria-label="Más acciones de ${gone}"]`).click();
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
}, info) => {
  await login(page);
  const name = `Tipo menú ${info.project.name}-${Date.now()}`;
  await createType(page, name);
  await page.goto("/cronograma/catalogos?vista=tipos");
  const menu = page
    .locator("li.catalog-item", { hasText: name })
    .locator("details.overflow-menu");
  await menu.locator("summary").click();
  await expect(menu).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await menu.locator("summary").click();
  await expect(menu).toHaveAttribute("open", "");
  await page.getByRole("heading", { name: "Tipos de actividad" }).click();
  await expect(menu).not.toHaveAttribute("open", "");
});
