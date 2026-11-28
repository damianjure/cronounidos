import { test, expect, type Page } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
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
test("seguimiento UX: canción conserva todos los campos, sección y foco ante ambos proveedores inválidos", async ({
  page,
}, info) => {
  await login(page);
  await page.goto("/recursos?tab=contenidos&vista=catalogo#songs");
  const form = page.locator("details").filter({
    has: page.locator("summary", { hasText: /^Agregar canciones$/ }),
  });
  await form.locator("summary").click();
  const title = `Canción recuperación QA ${info.project.name}-${Date.now()}`;
  await form.getByLabel("Título", { exact: true }).fill(title);
  await form.getByLabel("Artista", { exact: true }).fill("Grupo ficticio");
  await form.getByLabel("Activo en el catálogo", { exact: true }).uncheck();
  await form
    .locator("input[name=spotifyUrl]")
    .fill("https://example.invalid/spotify");
  await form
    .getByRole("button", { name: "Agregar al catálogo", exact: true })
    .click();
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
  // «Contenidos» es hoy la pestaña de «Recursos» (DECISIONS 25/11/2026); la
  // dirección vieja solo redirige con la vista y el ancla.
  await expect(page).toHaveURL(
    /\/recursos\?tab=contenidos&vista=catalogo#songs$/,
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `/tmp/crono-followup-${info.project.name}-catalog.png`,
    fullPage: false,
  });
  await spotify.fill("https://open.spotify.com/track/0000000000000000000000");
  await form
    .locator("input[name=youtubeUrl]")
    .fill("https://example.invalid/youtube");
  await form
    .getByRole("button", { name: "Agregar al catálogo", exact: true })
    .click();
  await expect(form.locator("input[name=youtubeUrl]")).toBeFocused();
  await expect(spotify).toHaveValue(
    "https://open.spotify.com/track/0000000000000000000000",
  );
  await form
    .locator("input[name=youtubeUrl]")
    .fill("https://www.youtube.com/watch?v=abcdefghijk");
  await form
    .getByRole("button", { name: "Agregar al catálogo", exact: true })
    .click();
  await expect(form.getByRole("status")).toHaveText("Catálogo actualizado.");
  await expect(form.getByLabel("Título", { exact: true })).toHaveValue("");
  await expect(
    form.getByLabel("Activo en el catálogo", { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  const saved = page
    .locator("li")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await saved.locator("summary", { hasText: /^Editar$/ }).click();
  const edit = saved.locator("form").filter({
    has: page.getByRole("button", { name: "Guardar cambios", exact: true }),
  });
  await edit.getByLabel("Artista", { exact: true }).fill("Artista corregido");
  await edit
    .locator("input[name=youtubeUrl]")
    .fill("https://example.invalid/no-video");
  await edit
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await expect(edit.locator("input[name=youtubeUrl]")).toBeFocused();
  await expect(edit.getByLabel("Artista", { exact: true })).toHaveValue(
    "Artista corregido",
  );
  await expect(edit.getByLabel("Título", { exact: true })).toHaveValue(title);
  await page.goto("/recursos?tab=canciones&q=" + encodeURIComponent(title));
  // La biblioteca muestra cada canción como fila con su título y sus enlaces:
  // el título va en negrita y el enlace de Spotify nombra la canción.
  const libraryRow = page.locator("li.song-row").filter({ hasText: title });
  await expect(libraryRow).toBeVisible();
  await expect(libraryRow.locator("strong")).toHaveText(title);
  await expect(
    libraryRow.getByRole("link", {
      name: `Escuchar «${title}» en Spotify (se abre en otra pestaña)`,
      exact: true,
    }),
  ).toHaveAttribute("rel", "noopener noreferrer");
});
test("seguimiento UX: recurso conserva título y tipo al rechazar HTTP", async ({
  page,
}) => {
  await login(page);
  await page.goto("/recursos?tab=contenidos&vista=catalogo#resources");
  const form = page.locator("details").filter({
    has: page.locator("summary", { hasText: /^Agregar recursos$/ }),
  });
  await form.locator("summary").click();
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
  await expect(form).toHaveAttribute("open", "");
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
    await expect(p).toHaveURL(/\/ingresar$/);
    await expect(
      p.getByRole("link", { name: "Preparar una reunión", exact: true }),
    ).toHaveCount(0);
  } finally {
    await anon.close();
  }
});
