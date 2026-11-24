import { test, expect } from "../helpers/local-browser";

// Navigation access resolves in the browser after the first render. Until then
// the shell shows the guest frame; resolving it must not remount the page, or
// anything typed meanwhile is lost.
test("resolver la navegación no reinicia la página ni lo ya escrito", async ({
  page,
}) => {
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
  // Hold the browser's own data reads so the shell stays in its loading frame.
  await page.route(/\/rest\/v1\//, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.goto("/cronograma/nueva");
  // Desde el 05/11 «Inicio» vive dentro del menú de cuenta: se espera el menú.
  await expect(page.getByLabel("Menú de cuenta")).toHaveCount(0);
  const title = page.getByLabel("Título", { exact: true });
  await title.fill("Escrito antes de cargar el menú");
  await expect(page.getByLabel("Menú de cuenta")).toBeVisible({
    timeout: 15_000,
  });
  await expect(title).toHaveValue("Escrito antes de cargar el menú");
});
