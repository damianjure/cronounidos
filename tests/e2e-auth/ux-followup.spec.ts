import { test, expect, type Page } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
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
test("seguimiento UX: canción conserva todos los campos, sección y foco ante ambos proveedores inválidos", async ({
  page,
}, info) => {
  await login(page);
  const title = `Canción recuperación QA ${info.project.name}-${Date.now()}`;
  // Songs are added and edited in «Canciones».
  await page.goto("/recursos?tab=canciones&agregar=1");
  const add = page.locator("details.add-song form.stack");
  await add.locator('input[name="title"]').fill(title);
  await add.locator('input[name="artist"]').fill("Grupo ficticio");
  await add.getByRole("button", { name: "Agregar" }).click();
  await expect(page).toHaveURL(/ok=agregada/);
  await page.goto("/recursos?tab=canciones&q=" + encodeURIComponent(title));
  const row = page.locator("li.song-row").filter({ hasText: title });
  await row.locator(".song-summary").click();
  // A dialog on the phone, a column beside the list on a computer.
  const form = page
    .locator(".detail-sheet details.song-data")
    .filter({ hasText: "Editar canción" });
  await form.locator("summary").first().click();
  const save = form.getByRole("button", {
    name: "Guardar cambios",
    exact: true,
  });
  await form.getByLabel("Activo en el catálogo", { exact: true }).uncheck();
  await form
    .locator("input[name=spotifyUrl]")
    .fill("https://example.invalid/spotify");
  await save.click();
  const spotify = form.locator("input[name=spotifyUrl]");
  await expect(spotify).toHaveAttribute("aria-invalid", "true");
  await expect(spotify).toBeFocused();
  await expect(form).toHaveAttribute("open", "");
  await expect(form.getByLabel("Título", { exact: true })).toHaveValue(title);
  await expect(form.getByLabel("Artista", { exact: true })).toHaveValue(
    "Grupo ficticio",
  );
  await expect(
    form.getByLabel("Activo en el catálogo", { exact: true }),
  ).not.toBeChecked();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `/tmp/crono-followup-${info.project.name}-song.png`,
    fullPage: false,
  });
  await spotify.fill("https://open.spotify.com/track/0000000000000000000000");
  await form
    .locator("input[name=youtubeUrl]")
    .fill("https://example.invalid/youtube");
  await save.click();
  await expect(form.locator("input[name=youtubeUrl]")).toBeFocused();
  await expect(spotify).toHaveValue(
    "https://open.spotify.com/track/0000000000000000000000",
  );
  await form
    .locator("input[name=youtubeUrl]")
    .fill("https://www.youtube.com/watch?v=abcdefghijk");
  await save.click();
  await expect(form.getByRole("status")).toHaveText("Catálogo actualizado.");
  await page.goto("/recursos?tab=canciones&q=" + encodeURIComponent(title));
  // La biblioteca muestra cada canción como fila con su título y sus enlaces:
  // el título va en negrita y el enlace de Spotify nombra la canción.
  const libraryRow = page.locator("li.song-row").filter({ hasText: title });
  await expect(libraryRow).toBeVisible();
  await expect(libraryRow.locator("strong")).toHaveText(title);
  await expect(
    // In its row on the phone, in the open song's header on a computer.
    page.getByRole("link", {
      name: `Escuchar «${title}» en Spotify (se abre en otra pestaña)`,
      exact: true,
    }),
  ).toHaveAttribute("rel", "noopener noreferrer");
});
test("seguimiento UX: recurso conserva título y tipo al rechazar HTTP", async ({
  page,
}, info) => {
  await login(page);
  await page.goto("/recursos?tab=contenidos&vista=catalogo&tipo=resources");
  // The phone unfolds the form; the computer opens it beside the list.
  const mobile = info.project.name.startsWith("mobile");
  const form = mobile
    ? page.locator("details.catalog-add")
    : page.locator(".library-item:not([hidden])");
  if (mobile) await form.locator(":scope > summary").click();
  else await page.getByRole("button", { name: /^\+ / }).click();
  await form
    .getByLabel("Título", { exact: true })
    .fill("Documento ficticio a corregir");
  await form.locator("select[name=resourceType]").selectOption("document");
  await form.locator("input[name=url]").fill("http://example.invalid/document");
  await form
    .getByRole("button", { name: "Agregar al catálogo", exact: true })
    .click();
  await expect(form.locator("input[name=url]")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(form.locator("input[name=url]")).toBeFocused();
  await expect(form.getByLabel("Título", { exact: true })).toHaveValue(
    "Documento ficticio a corregir",
  );
  await expect(form.locator("select[name=resourceType]")).toHaveValue(
    "document",
  );
  if (mobile) await expect(form).toHaveAttribute("open", "");
  else
    await expect(
      form.getByRole("heading", { name: /^Agregar / }),
    ).toBeVisible();
});
test("seguimiento UX: Inicio usa ruta protegida y primer paso respeta la sesión", async ({
  page,
  browser,
}, info) => {
  await login(page);
  // Axe must not read the loading skeleton, which has no heading yet.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `/tmp/crono-followup-${info.project.name}-home.png`,
    fullPage: false,
  });
  await expect(
    page.getByText("La base de Crono US ya está conectada.", { exact: false }),
  ).toHaveCount(0);
  // Desde el 05/11 «Inicio» vive dentro del menú de cuenta.
  await page.getByLabel("Menú de cuenta").click();
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Inicio", exact: true })
    .click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByLabel("Contraseña", { exact: true })).toHaveCount(0);
  await page.goto("/mas");
  // «Inicio» is part of the bottom bar / sidebar now, not of the «Más» list.
  await page
    .getByRole("navigation", { name: /^Navegación (principal|móvil)$/ })
    .getByRole("link", { name: "Inicio", exact: true })
    .click();
  await expect(page).toHaveURL(/\/inicio$/);
  const anon = await browser.newContext();
  try {
    const p = await anon.newPage();
    await p.goto("http://127.0.0.1:3101/inicio");
    // Signing in keeps the requested page (#367, «sign-in return»).
    await expect(p).toHaveURL(/\/ingresar\?volver=%2Finicio$/);
    await expect(
      p.getByRole("link", { name: "Preparar una reunión", exact: true }),
    ).toHaveCount(0);
  } finally {
    await anon.close();
  }
});
