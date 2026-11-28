import { expect, test } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
// Required fields append a visible " *" to the label text.
const label = (text: string) => new RegExp(`^${text}( \\*)?$`);
test("alta unificada: datos y perfil conservados sin enviar; revisión explícita por teclado", async ({
  page,
}, info) => {
  await page.goto("/ingresar");
  await page
    .getByLabel(label("Correo electrónico"))
    .fill("e2e-admin@cronounidos.invalid");
  // Ingresar va en dos pasos: el correo primero, la contraseña después.
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
  await page
    .getByLabel(label("Contraseña"))
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await page.goto("/personas?view=personas");
  await page
    .getByRole("button", { name: "Agregar persona", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Agregar persona",
    exact: true,
  });
  const name = `Unificada ${info.project.name}-${Date.now()}`;
  await dialog.getByLabel(label("Nombre")).fill(name);
  await dialog.getByLabel(label("Apellido")).fill("Ficticia");
  await dialog
    .getByLabel(label("Correo de contacto"))
    .fill(`contacto-${Date.now()}@example.invalid`); // único por corrida: el mismo correo activa el aviso de duplicados
  await dialog
    .getByLabel(label("Teléfono de contacto"))
    .fill("+54 11 5555 0100");
  // V2: ya no hay «Perfil solicitado»; el acceso se pide con rol especial y niveles por equipo.
  await dialog.getByLabel("Rol especial (opcional)").selectOption("consulta");
  await dialog
    .getByLabel(label("Correo para invitar"))
    .fill("sin-envio@example.invalid");
  await dialog
    .getByRole("button", { name: "Guardar e invitar…", exact: true })
    .click();
  const confirm = dialog.getByRole("button", {
    name: "Confirmar y guardar e invitar",
    exact: true,
  });
  await page.screenshot({ path: info.outputPath("alta-revision.png") });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  // Summary review must focus the explicit action; cancel must not discard fields.
  await expect(confirm).toBeFocused();
  await dialog
    .getByRole("button", { name: "Volver sin enviar", exact: true })
    .click();
  await expect(dialog.getByLabel(label("Nombre"))).toHaveValue(name);
  await dialog
    .getByRole("button", { name: "Guardar persona", exact: true })
    .click();
  await expect(dialog.getByRole("status")).toContainText(
    "Persona guardada. Falta invitarla",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath("alta-unificada.png") });
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page.goto("/personas?view=invitaciones");
  const request = page.getByRole("listitem").filter({
    has: page.getByRole("heading", {
      name: name + " Ficticia · Pastor",
      exact: true,
    }),
  });
  // Enter on the single email field opens review but must not POST an invitation.
  const email = request.getByLabel(label("Correo para invitar"));
  let posts = 0;
  page.on("request", (r) => {
    // Only submissions to the app count; the menu's Supabase RPCs are POSTs too.
    if (
      r.method() === "POST" &&
      new URL(r.url()).origin === new URL(page.url()).origin
    )
      posts++;
  });
  await email.press("Enter");
  await expect(
    request.getByRole("button", {
      name: "Confirmar envío de invitación",
      exact: true,
    }),
  ).toBeFocused();
  expect(posts).toBe(0);
  await request.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(
    request.getByRole("button", { name: "Revisar invitación…", exact: true }),
  ).toBeFocused();
});
