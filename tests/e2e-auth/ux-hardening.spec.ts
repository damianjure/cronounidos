import { test, expect, type Page } from "../helpers/local-browser";
import { startBlankMeeting } from "./new-meeting";

// Misma convención que flows.spec.ts (freeDate): Nueva reunión rechaza dos
// reuniones con el mismo inicio (E13), así que cada corrida necesita su propio
// día y los días fijos de otros specs no sirven: flows.spec.ts crea reuniones
// publicadas el 2026-11-20 y ocupa los offsets 0..3 de su propia franja. Este
// archivo reserva el offset 8, tan lejos del bloque 0..3 que el día no puede
// coincidir aunque el reloj avance entre un archivo y el otro a mitad de
// corrida: (n*4+8) nunca es igual a (m*4+k) con k entre 0 y 3.
function freeDate(offset: number) {
  const day = (Math.floor(Date.now() / 1000) % 3000) * 4 + offset;
  return new Date(Date.UTC(2031, 0, 1) + day * 86_400_000)
    .toISOString()
    .slice(0, 10);
}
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
test("un error del servidor en Nueva reunión conserva todos los valores", async ({
  page,
}) => {
  await login(page);
  await page.goto("/cronograma/nueva");
  await startBlankMeeting(page, freeDate(8));
  await page
    .getByLabel("Título", { exact: true })
    .fill("Reunión ficticia a corregir");
  // Nueva reunión ya no ofrece la zona horaria: viaja como campo oculto. Se
  // fuerza un valor inválido (como lo haría una petición manipulada) para
  // ejercer el error del servidor.
  // Se cambia al enviar: si una consulta del día vuelve antes, React repinta el
  // formulario y repone el valor del campo.
  await page.locator('input[name="timezone"]').evaluate((el) => {
    (el as HTMLInputElement).form!.addEventListener("formdata", (event) =>
      event.formData.set("timezone", "INVALID"),
    );
  });
  await page
    .getByRole("button", { name: "Crear borrador", exact: true })
    .click();
  // Se conservan los demás campos.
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
  // El enlace de vuelta ahora se llama «Equipos» y convive con la pestaña del
  // mismo nombre de la navegación de secciones: se acota a la ficha del equipo.
  await page
    .getByRole("region", { name: `Equipo ${name}`, exact: true })
    .getByRole("link", { name: "Equipos", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Buscar equipo", exact: true })
    .fill(name);
  await page.getByText("Filtros", { exact: true }).click();
  // Filtros nativos: la URL la escribe replaceState y `useSearchParams` la
  // refleja en el siguiente render, no en el mismo tick. Esperar el eco de
  // cada filtro evita que el siguiente se combine con el estado anterior.
  await page.getByLabel("Estado", { exact: true }).selectOption("active");
  await expect(page.getByLabel("Estado", { exact: true })).toHaveValue(
    "active",
  );
  await page.getByLabel("Orden", { exact: true }).selectOption("desc");
  await expect(page.getByLabel("Orden", { exact: true })).toHaveValue("desc");
  expect(page.url()).not.toContain(encodeURIComponent(name));
  expect(new URL(page.url()).searchParams.get("status")).toBe("active");
  await page.reload();
  await expect(
    page.getByRole("searchbox", { name: "Buscar equipo", exact: true }),
  ).toHaveValue(name);
  await page.getByText("Filtros", { exact: true }).click();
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
test("alta no pide el nombre: se completa después en «Completá tus datos»", async ({
  page,
}) => {
  await page.goto("/registro");
  await expect(page.getByLabel("Nombre visible", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByLabel("Correo electrónico", { exact: true }),
  ).toBeVisible();
});
