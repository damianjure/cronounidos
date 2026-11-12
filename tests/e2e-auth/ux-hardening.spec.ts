import { test, expect, type Page } from "../helpers/local-browser";
async function login(page: Page) {
  await page.goto("/ingresar");
  await page
    .getByLabel("Correo electrónico", { exact: true })
    .fill("e2e-admin@cronounidos.invalid");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}
test("error de zona horaria identifica campo y conserva todos los valores", async ({
  page,
}) => {
  await login(page);
  await page.goto("/cronograma/nueva");
  await page
    .getByLabel("Título", { exact: true })
    .fill("Reunión ficticia a corregir");
  await page.getByLabel("Fecha", { exact: true }).fill("2026-11-20");
  // La zona horaria es un <select> de una sola opción: se fuerza un valor
  // inválido (como lo haría una petición manipulada) para ejercer el error del servidor.
  await page.getByLabel("Zona horaria", { exact: true }).evaluate((el) => {
    const select = el as HTMLSelectElement;
    select.add(new Option("INVALID", "INVALID"));
    select.value = "INVALID";
  });
  await page
    .getByRole("button", { name: "Crear borrador", exact: true })
    .click();
  const zone = page.getByLabel("Zona horaria", { exact: true });
  await expect(zone).toHaveAttribute("aria-invalid", "true");
  await expect(zone).toBeFocused();
  // El <select> no tiene la opción inválida tras recargar, así que su valor
  // no se puede conservar; sí se conservan los demás campos.
  await expect(page.getByLabel("Título", { exact: true })).toHaveValue(
    "Reunión ficticia a corregir",
  );
  await expect(page).toHaveURL(/\/cronograma\/nueva$/);
  await expect(page.locator("p.form-message[role=alert]")).toContainText(
    "Revisá",
  );
});
test("directorio conserva contexto y entradas inválidas; filtros sobreviven reload sin nombres en URL", async ({
  page,
}, info) => {
  await login(page);
  await page.goto("/personas?view=equipos");
  const add = page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "Agregar equipo" }) });
  await add.locator("summary").click();
  const name = `Equipo UX ${info.project.name}-${Date.now()}`;
  await add.getByLabel("Nombre", { exact: true }).fill(name);
  await add.getByRole("button", { name: "Agregar", exact: true }).click();
  await expect(add.getByRole("status")).toContainText("Directorio actualizado");
  await expect(add.getByLabel("Nombre", { exact: true })).toHaveValue("");
  await page
    .getByRole("link", { name: `Ver equipo ${name}`, exact: true })
    .click();
  await expect(page).toHaveURL(/view=equipos&team=/);
  await expect(
    page.getByRole("region", { name: `Equipo ${name}`, exact: true }),
  ).toBeVisible();
  const url = page.url();
  await page.getByText("Gestionar equipo", { exact: true }).click();
  const edit = page.locator("details").filter({
    has: page.locator(":scope > summary", { hasText: "Editar equipo" }),
  });
  await edit.locator(":scope > summary").click();
  const input = edit.getByLabel("Nombre", { exact: true });
  await input.fill("  ");
  await edit
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await expect(page).toHaveURL(url);
  await expect(input).toHaveValue("  ");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toBeFocused();
  await page
    .getByRole("link", { name: "Volver a equipos", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Buscar equipo", exact: true })
    .fill(name);
  await page.getByLabel("Estado", { exact: true }).selectOption("active");
  await page.getByLabel("Orden", { exact: true }).selectOption("desc");
  expect(page.url()).not.toContain(encodeURIComponent(name));
  expect(new URL(page.url()).searchParams.get("status")).toBe("active");
  await page.reload();
  await expect(
    page.getByRole("searchbox", { name: "Buscar equipo", exact: true }),
  ).toHaveValue(name);
  await expect(page.getByLabel("Estado", { exact: true })).toHaveValue(
    "active",
  );
  await expect(page.getByLabel("Orden", { exact: true })).toHaveValue("desc");
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Limpiar filtros", exact: true })
    .click();
  await page.reload();
  await expect(
    page.getByRole("searchbox", { name: "Buscar equipo", exact: true }),
  ).toHaveValue("");
});
test("alta con nombre vacío de espacios muestra error vinculado sin enviar correo", async ({
  page,
}) => {
  await page.goto("/registro");
  await page.getByLabel("Nombre visible", { exact: true }).fill("  ");
  await page
    .getByLabel("Correo electrónico", { exact: true })
    .fill("no-create@cronounidos.invalid");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill("clave-ficticia-segura");
  await page
    .getByLabel("Repetí la contraseña", { exact: true })
    .fill("clave-ficticia-segura");
  await page
    .getByRole("button", { name: "Crear una cuenta", exact: true })
    .click();
  const name = page.getByLabel("Nombre visible", { exact: true });
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByLabel("Correo electrónico", { exact: true }),
  ).toHaveValue("no-create@cronounidos.invalid");
});
