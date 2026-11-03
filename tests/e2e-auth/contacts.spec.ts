import { expect, test } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";

test("contactos: guardar, recargar, corregir validación y vaciar sin crear accesos", async ({
  page,
}, info) => {
  await page.goto("/ingresar");
  await page
    .getByLabel("Correo electrónico", { exact: true })
    .fill("e2e-admin@cronounidos.invalid");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await page.goto("/personas?view=personas");
  const name = `Contacto QA ${info.project.name}-${Date.now()}`;
  await page
    .getByRole("button", { name: "Agregar persona", exact: true })
    .click();
  const add = page.getByRole("dialog", {
    name: "Agregar persona",
    exact: true,
  });
  await add.locator("input[name=firstName]").fill(name);
  await add.locator("input[name=lastName]").fill("Ficticia");
  await add
    .getByRole("button", { name: "Guardar persona", exact: true })
    .click();
  await expect(add.getByRole("status")).toContainText("guardados");
  await add.getByRole("button", { name: "Cerrar", exact: true }).click();
  const row = page.getByRole("listitem").filter({
    has: page.getByRole("button", { name: `${name} Ficticia`, exact: true }),
  });
  await expect(row).toBeVisible();
  const mobile = info.project.name.startsWith("mobile");
  const panel = mobile
    ? page.getByRole("dialog", { name: `${name} Ficticia`, exact: true })
    : row;
  if (mobile)
    await row
      .getByRole("button", { name: `${name} Ficticia`, exact: true })
      .click();
  if (!mobile)
    await row.getByLabel(`Gestionar ${name} Ficticia`, { exact: true }).click();
  const contact = panel
    .locator("summary")
    .filter({ hasText: /^Editar contacto$/ })
    .locator("..");
  await contact.locator("summary").click();
  await contact
    .getByLabel("Correo de contacto", { exact: true })
    .fill("ficticia@example.invalid");
  await contact.getByLabel("Teléfono de contacto", { exact: true }).fill("123");
  await contact
    .getByRole("button", { name: "Guardar contacto", exact: true })
    .click();
  await expect(
    contact.getByLabel("Teléfono de contacto", { exact: true }),
  ).toHaveAttribute("aria-invalid", "true");
  await expect(
    contact.getByLabel("Correo de contacto", { exact: true }),
  ).toHaveValue("ficticia@example.invalid");
  await contact
    .getByLabel("Teléfono de contacto", { exact: true })
    .fill("+54 11 5555 0100");
  await contact
    .getByRole("button", { name: "Guardar contacto", exact: true })
    .click();
  await expect(contact.getByRole("status")).toContainText(
    "No se enviaron invitaciones",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: info.outputPath("contactos.png"),
    fullPage: false,
  });
  await page.reload();
  if (mobile)
    await row
      .getByRole("button", { name: `${name} Ficticia`, exact: true })
      .click();
  await expect(
    panel.getByText("Correo: ficticia@example.invalid", { exact: true }),
  ).toBeVisible();
  if (!mobile)
    await row.getByLabel(`Gestionar ${name} Ficticia`, { exact: true }).click();
  await contact.locator("summary").click();
  await expect(
    contact.getByLabel("Teléfono de contacto", { exact: true }),
  ).toHaveValue("+54 11 5555 0100");
  await contact.getByLabel("Correo de contacto", { exact: true }).fill("");
  await contact.getByLabel("Teléfono de contacto", { exact: true }).fill("");
  await contact
    .getByRole("button", { name: "Guardar contacto", exact: true })
    .click();
  await expect(contact.getByRole("status")).toContainText(
    "Contacto actualizado",
  );
  await expect(
    panel.getByText("Correo: Sin cargar", { exact: true }),
  ).toBeVisible();
});
