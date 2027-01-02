import {
  addMember,
  finishMobileEdit,
  openMobileEdit,
  privateNote,
} from "../helpers/mobile-editor";
import {
  expect,
  request as apiRequest,
  test,
  type Page,
} from "../helpers/local-browser";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";
import AxeBuilder from "@axe-core/playwright";
import { openActivityPicker } from "../helpers/editor-add";

const email = "e2e-admin@cronounidos.invalid";

import { startBlankMeeting } from "./new-meeting";
import { createTeamOnly } from "./new-team";
// Nueva reunión rechaza dos reuniones con el mismo inicio (E13), así que cada
// corrida y cada proyecto necesitan su propio día: fechas fijas chocaban.
function freeDate(offset: number) {
  const day = (Math.floor(Date.now() / 1000) % 3000) * 4 + offset;
  return new Date(Date.UTC(2031, 0, 1) + day * 86_400_000)
    .toISOString()
    .slice(0, 10);
}
async function login(page: Page) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

async function addActivity(page: Page, typeName?: string) {
  await finishMobileEdit(page);
  const picker = await openActivityPicker(page);
  if (typeName)
    await picker.getByLabel("Buscar tipo de actividad").fill(typeName);
  await picker
    .getByRole("button", { name: typeName ?? /Actividad personalizada/ })
    .click();
  await picker
    .getByRole("button", { name: "Crear actividad", exact: true })
    .click();
}

// "Más acciones" holds the secondary live controls; open it only if closed.
async function openMore(page: import("@playwright/test").Page) {
  await page
    .getByRole("region", { name: "Acciones en vivo", exact: true })
    .getByRole("button", { name: "Más acciones", exact: true })
    .click();
}

test("directorio: persona, equipo, rol e integrante por UI", async ({
  page,
}, info) => {
  await login(page);
  await page.goto("/personas?view=personas");
  const suffix = `${info.project.name}-${Date.now()}`;
  const personName = `Persona ${suffix}`;
  const teamName = `Equipo ${suffix}`;
  const roleName = `Rol ${suffix}`;

  await page
    .getByRole("button", { name: "Agregar persona", exact: true })
    .click();
  const addPerson = page.getByRole("dialog", {
    name: "Agregar persona",
    exact: true,
  });
  await addPerson
    .getByRole("button", { name: /^Cargar con todos los datos/ })
    .click();
  await addPerson.locator('input[name="firstName"]').fill(personName);
  await addPerson.locator('input[name="lastName"]').fill("Ficticia");
  await addPerson
    .getByRole("button", { name: "Guardar persona", exact: true })
    .click();
  await expect(addPerson.getByRole("status")).toContainText("guardados");
  await addPerson.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(
    page.locator("strong").filter({ hasText: `${personName} Ficticia` }),
  ).toBeVisible();

  await page
    .getByRole("navigation", { name: "Secciones de personas y equipos" })
    .getByRole("link", { name: "Equipos", exact: true })
    .click();
  await createTeamOnly(page, teamName);
  const team = page.getByRole("region", {
    name: `Equipo ${teamName}`,
    exact: true,
  });
  const rolesTab = team.getByRole("tab", { name: "Funciones", exact: true });
  if (info.project.name === "mobile-auth") await rolesTab.click();
  const addRole = team
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "Agregar función" }) });
  await addRole.locator("summary").click();
  await addRole.locator('input[name="name"]').fill(roleName);
  await addRole.getByRole("button", { name: "Agregar" }).click();
  await expect(page.getByText(roleName)).toBeVisible();

  const updatedTeam = page.getByRole("region", {
    name: `Equipo ${teamName}`,
    exact: true,
  });
  const membersTab = updatedTeam.getByRole("tab", {
    name: "Integrantes",
    exact: true,
  });
  if (info.project.name === "mobile-auth") await membersTab.click();
  await addMember(page, updatedTeam, `${personName} Ficticia`);
  const finalTeam = page.getByRole("region", {
    name: `Equipo ${teamName}`,
    exact: true,
  });
  await expect(finalTeam).toContainText(`${personName} Ficticia`);
  await expect(page).toHaveURL(/view=equipos&team=/);
  await page
    .getByRole("navigation", { name: "Secciones de personas y equipos" })
    .getByRole("link", { name: "Personas", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Buscar persona", exact: true })
    .fill(personName);
  const rows = page.getByRole("list", { name: "Personas del directorio" });
  await expect(rows.locator(":scope > li")).toHaveCount(1);
  // The table of a computer shortens it: «Sin cuenta».
  await expect(rows).toContainText(
    info.project.name === "mobile-auth" ? "Sin cuenta vinculada" : "Sin cuenta",
  );
  await expect(rows).toContainText(teamName);
  await page.getByText("Filtros", { exact: true }).click();
  await page
    .getByLabel("Equipo", { exact: true })
    .selectOption({ label: teamName });
  await expect(rows.locator(":scope > li")).toHaveCount(1);
  await page.getByLabel("Estado", { exact: true }).selectOption("inactive");
  await expect(rows.locator(":scope > li")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Limpiar filtros", exact: true })
    .click();
  await expect(rows).toContainText(`${personName} Ficticia`);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({
    path: info.outputPath("directorio-personas.png"),
    fullPage: true,
  });
  await page
    .getByRole("navigation", { name: "Secciones de personas y equipos" })
    .getByRole("link", { name: "Invitaciones", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Enviadas", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Secciones de personas y equipos" })
    .getByRole("link", { name: "Equipos", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: `Ver equipo ${teamName}` }),
  ).toBeVisible();
});

test("contenidos y Storage privado: crea catálogo, sube PNG y exige sesión", async ({
  page,
}, info) => {
  await login(page);
  const suffix = `${info.project.name}-${Date.now()}`;
  const songName = `Canción ${suffix}`;
  const fileName = `Imagen ${suffix}`;
  // On a computer: the list at the left and the chosen item at the right.
  const desk = info.project.name === "desktop-auth";
  // A row of the catalog: on a phone, one fold per item.
  const rowNamed = (name: string) =>
    desk
      ? page.locator(".library-rows > li").filter({ hasText: name })
      : page.locator("details.fold-row").filter({
          has: page.locator("summary > strong", { hasText: name }),
        });
  // Where the item and its forms are.
  const itemNamed = (name: string) =>
    desk
      ? page.locator(".library-item").filter({
          has: page.getByRole("heading", { name, exact: true }),
        })
      : rowNamed(name);
  // Opened before using it.
  const openRow = async (name: string) => {
    const row = rowNamed(name);
    if (desk) {
      await row.getByRole("button").click();
      const item = itemNamed(name);
      const edit = item.getByRole("button", { name: "Editar", exact: true });
      if ((await edit.getAttribute("aria-expanded")) === "false")
        await edit.click();
      return item;
    }
    if ((await row.getAttribute("open")) === null)
      await row.locator(":scope > summary").click();
    return row;
  };
  // Songs are added and edited in «Canciones».
  await page.goto("/recursos?tab=canciones&agregar=1");
  const addSong = page.locator("details.add-song form.stack");
  await addSong.locator('input[name="title"]').fill(songName);
  await addSong.getByRole("button", { name: "Agregar" }).click();
  await expect(page).toHaveURL(/ok=agregada/);
  await page.goto("/recursos?tab=canciones&q=" + encodeURIComponent(songName));
  const added = page.locator("li.song-row").filter({ hasText: songName });
  await expect(added.locator(".song-open")).toHaveCount(0);
  // A computer opens the first song by itself.
  if (!desk) await added.locator(".song-summary").click();
  await expect(added.locator(".song-summary")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  // A sheet over the list on a phone, a column beside it on a computer.
  const songSheet = page.locator(".detail-sheet").filter({
    has: page.getByRole("heading", { name: songName, exact: true }),
  });
  const data = songSheet.locator("details.song-data");
  await data.locator("summary").click();
  await data
    .locator('input[name="spotifyUrl"]')
    .fill("https://open.spotify.com/track/1234567890123456789012?si=test");
  await data
    .locator('input[name="youtubeUrl"]')
    .fill("https://youtu.be/abcdefghijk?t=30");
  await data.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(data.getByRole("status")).toHaveText("Catálogo actualizado.");
  await page.goto("/recursos?tab=canciones&q=" + encodeURIComponent(songName));
  // El título identifica el enlace que abre la ficha de esa canción.
  const libraryRow = page.locator("li.song-row").filter({ hasText: songName });
  await expect(libraryRow).toHaveCount(1);
  await expect(libraryRow.locator(".song-row-text > strong")).toHaveText(
    songName,
  );
  // The link keeps the normalized Spotify address: in the row on a phone, in
  // the column of the open song on a computer.
  await expect(
    (desk ? songSheet : libraryRow).getByRole("link", {
      name: `Escuchar «${songName}» en Spotify (se abre en otra pestaña)`,
      exact: true,
    }),
  ).toHaveAttribute(
    "href",
    "https://open.spotify.com/track/1234567890123456789012",
  );
  // Los dos servicios viven en la ficha, pestaña «Link».
  if (!desk) await libraryRow.locator(".song-summary").click();
  await songSheet.getByRole("link", { name: "Link", exact: true }).click();
  for (const [service, href] of [
    ["Spotify", "https://open.spotify.com/track/1234567890123456789012"],
    ["YouTube", "https://www.youtube.com/watch?v=abcdefghijk"],
  ] as const) {
    const serviceLink = page.getByRole("link", {
      name: `${service} (se abre en otra pestaña)`,
      exact: true,
    });
    await expect(serviceLink).toHaveAttribute("href", href);
    await expect(serviceLink).toHaveAttribute("target", "_blank");
  }
  await page.goto("/recursos?tab=contenidos&vista=catalogo&tipo=resources");
  for (const [provider, url] of [
    ["Google Drive", "https://drive.google.com/file/d/ficticio/view"],
    ["Canva", "https://www.canva.com/design/ficticio/view"],
  ]) {
    const addResource = desk
      ? itemNamed("Agregar recurso").locator(".panel")
      : page.locator("details.catalog-add");
    if (desk)
      await page
        .getByRole("button", { name: "+ Recurso", exact: true })
        .click();
    else if ((await addResource.getAttribute("open")) === null)
      await addResource.locator(":scope > summary").click();
    await addResource
      .locator('input[name="title"]')
      .fill(provider + " " + suffix);
    await addResource.locator('input[name="url"]').fill(url);
    await addResource
      .getByRole("button", { name: "Agregar al catálogo", exact: true })
      .click();
    const resource = await openRow(provider + " " + suffix);
    const resourceLink = resource.getByRole("link", {
      name: desk ? "Abrir" : "Abrir " + provider + " ↗",
      exact: true,
    });
    await expect(resourceLink).toHaveAttribute("href", url);
    await expect(resourceLink).toHaveAttribute("rel", "noopener noreferrer");
  }

  if (desk)
    await page.getByRole("button", { name: "+ Recurso", exact: true }).click();
  const upload = page.locator("details").filter({
    has: page.locator("summary", { hasText: "Subir archivo privado" }),
  });
  await upload.locator("summary").click();
  await upload.locator('input[name="title"]').fill(fileName);
  await upload
    .locator('input[type="file"]')
    .setInputFiles(path.resolve("public/icons/icon-192.png"));
  await upload.getByRole("button", { name: "Subir recurso" }).click();
  const row = await openRow(fileName);
  const link = row.getByRole("link", { name: "Abrir archivo privado" });
  await expect(link).toBeVisible();
  const resourceUrl = await link.getAttribute("href");
  expect(resourceUrl).toMatch(/^\/recursos\/[0-9a-f-]+$/);
  const authorized = await page
    .context()
    .request.get(resourceUrl!, { maxRedirects: 0 });
  expect(authorized.status()).toBe(307);
  expect(authorized.headers().location).toContain("/storage/v1/object/sign/");
  const anonymous = await apiRequest.newContext({
    baseURL: new URL(page.url()).origin,
  });
  try {
    const denied = await anonymous.get(resourceUrl!, { maxRedirects: 0 });
    expect(denied.status()).toBe(307);
    expect(denied.headers().location).toContain("/ingresar");
  } finally {
    await anonymous.dispose();
  }

  const replacement = row.locator("details").filter({
    has: page.locator("summary", { hasText: "Reemplazar archivo privado" }),
  });
  await replacement.locator("summary").click();
  const previousPath = await replacement
    .locator('input[name="oldPath"]')
    .inputValue();
  const storageClient = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    },
  );
  const signedIn = await storageClient.auth.signInWithPassword({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
  });
  expect(signedIn.error).toBeNull();
  const existsForUser = async (filePath: string) => {
    const slash = filePath.lastIndexOf("/");
    const { data, error } = await storageClient.storage
      .from("crono-resources")
      .list(filePath.slice(0, slash), {
        search: filePath.slice(slash + 1),
        limit: 100,
      });
    expect(error).toBeNull();
    return (
      data?.some((entry) => entry.name === filePath.slice(slash + 1)) ?? false
    );
  };
  expect(await existsForUser(previousPath)).toBe(true);
  const deniedDirectDelete = await storageClient.storage
    .from("crono-resources")
    .remove([previousPath]);
  expect(deniedDirectDelete.error).toBeNull();
  expect(deniedDirectDelete.data).toHaveLength(0);
  expect(await existsForUser(previousPath)).toBe(true);
  await replacement
    .locator('input[type="file"]')
    .setInputFiles(path.resolve("public/icons/icon-512.png"));
  await replacement.getByRole("button", { name: "Reemplazar archivo" }).click();
  if (desk) {
    // Saving closes the forms on a computer: open them again.
    await expect(
      row.getByRole("button", { name: "Editar", exact: true }),
    ).toHaveAttribute("aria-expanded", "false");
    await openRow(fileName);
  }
  await expect
    .poll(() =>
      itemNamed(fileName).locator('input[name="oldPath"]').first().inputValue(),
    )
    .not.toBe(previousPath);
  await expect(page.getByRole("status")).toContainText("Catálogo actualizado");
  const newPath = await itemNamed(fileName)
    .locator('input[name="oldPath"]')
    .first()
    .inputValue();
  expect(await existsForUser(previousPath)).toBe(false);
  expect(await existsForUser(newPath)).toBe(true);
  const replaced = await page
    .context()
    .request.get(resourceUrl!, { maxRedirects: 0 });
  expect(replaced.status()).toBe(307);
  const updatedRow = await openRow(fileName);
  const deletion = updatedRow.locator("details").filter({
    has: page.locator("summary", { hasText: "Eliminar archivo privado" }),
  });
  await deletion.locator("summary").click();
  await deletion.locator('input[name="confirm"]').check();
  await deletion
    .getByRole("button", { name: "Eliminar archivo privado" })
    .click();
  await expect(rowNamed(fileName)).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Catálogo actualizado");
  const removed = await page
    .context()
    .request.get(resourceUrl!, { maxRedirects: 0 });
  expect(removed.status()).toBe(404);
  expect(await existsForUser(newPath)).toBe(false);
});

test("tipos y plantillas: crea tipo versionado y guarda estructura", async ({
  page,
}, info) => {
  await login(page);
  const suffix = `${info.project.name}-${Date.now()}`;
  const typeName = `Tipo ${suffix}`;
  const meetingName = `Base ${suffix}`;
  const templateName = `Plantilla ${suffix}`;
  await page.goto("/cronograma/catalogos?vista=tipos");
  await page.getByRole("button", { name: "+ Nuevo tipo de actividad" }).click();
  const addType = page.getByRole("dialog");
  await addType
    .getByRole("textbox", { name: "Nombre del tipo" })
    .fill(typeName);
  await addType
    .getByRole("textbox", { name: "Identificador del campo" })
    .fill("referencia_e2e");
  await addType
    .getByRole("textbox", { name: "Etiqueta" })
    .fill("Referencia ficticia");
  // A typed field that was not added blocks the save instead of being dropped.
  await addType.getByRole("button", { name: "Crear tipo" }).click();
  await expect(addType.getByRole("alert")).toContainText(
    "Falta agregar el campo",
  );
  await addType.getByRole("button", { name: "Agregar campo al tipo" }).click();
  await addType.getByRole("button", { name: "Crear tipo" }).click();
  // Leaving before the answer would cancel the save.
  await expect(addType).toBeHidden();
  // Guardar un tipo vuelve a «Reuniones»: la lista vive en la otra pestaña y
  // cada fila abre su hoja.
  await page.goto("/cronograma/catalogos?vista=tipos");
  const row = page.getByRole("button", { name: new RegExp(typeName) });
  await row.click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Cambio guardado.")).toBeVisible();

  await page.goto("/cronograma/nueva");
  await startBlankMeeting(page, freeDate(0));
  await page.locator('input[name="title"]').fill(meetingName);
  await page.getByRole("button", { name: "Crear borrador" }).click();
  await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}(\?creada=1)?$/);
  await addActivity(page, typeName);
  await finishMobileEdit(page);
  // En mobile «Guardar actividad» de la hoja ya persiste el borrador
  // y la barra dice «Guardado»; en escritorio
  // el panel es inline y el autoguardado lo hace a los 4 s.
  // Sin botón: el borrador se guarda solo a los 4 s y la barra dice «Guardado».
  await expect(page.locator(".editor-save-status")).toHaveText("Guardado", {
    timeout: 20_000,
  });
  await page.locator('summary[aria-label="Más acciones"]').click();
  await page.getByRole("button", { name: "Guardar como plantilla" }).click();
  const templateSheet = page.getByRole("dialog", {
    name: "Guardar como plantilla",
  });
  await expect(
    templateSheet.getByRole("button", { name: "Guardar como plantilla" }),
  ).toBeEnabled();
  await templateSheet
    .getByRole("textbox", { name: "Nombre de la plantilla" })
    .fill(templateName);
  await templateSheet
    .getByRole("button", { name: "Guardar como plantilla" })
    .click();
  // Saving a template keeps the person in the editor.
  await expect(page).toHaveURL(
    /\/cronograma\/[0-9a-f-]{36}\?guardada=plantilla$/,
  );

  const selectedName = `Seleccionada ${suffix}`;
  await page.goto("/cronograma/nueva");
  await page.getByRole("button", { name: /Actividades y puestos$/ }).click();
  await page.getByRole("button", { name: templateName }).click();
  await page.locator('input[name="date"]').fill(freeDate(1));
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.locator('input[name="title"]').fill(selectedName);
  await page.getByRole("button", { name: "Crear borrador" }).click();
  await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}(\?creada=1)?$/);
  await page.goto("/cronograma/catalogos");
  await page.getByRole("button", { name: new RegExp(templateName) }).click();
  const templateRow = page.getByRole("dialog");
  const actionFits = await templateRow.evaluate((row) => {
    const button = row.querySelector<HTMLButtonElement>(
      ".catalog-template-action",
    )!;
    const buttonBox = button.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    return {
      left: buttonBox.left,
      right: buttonBox.right,
      rowLeft: rowBox.left,
      rowRight: rowBox.right,
    };
  });
  expect(
    actionFits.left >= actionFits.rowLeft &&
      actionFits.right <= actionFits.rowRight - 8,
  ).toBe(true);
  // Replacing a template's content asks first; cancelling changes nothing.
  await templateRow
    .locator('select[name="meetingId"]')
    .selectOption({ index: 1 });
  await templateRow
    .getByRole("button", { name: "Actualizar plantilla" })
    .click();
  const replace = page.getByRole("alertdialog", {
    name: "¿Reemplazar el contenido de la plantilla?",
  });
  await expect(replace).toBeVisible();
  await replace.getByRole("button", { name: "Cancelar" }).click();
  await expect(replace).toHaveCount(0);
  // «Aplicar» es un pliegue dentro de la hoja de la plantilla.
  await templateRow
    .locator("summary", { hasText: "Aplicar a reuniones existentes" })
    .click();
  await templateRow
    .getByRole("group", { name: "Reuniones para actualizar" })
    .getByLabel(new RegExp(selectedName))
    .check();
  await templateRow.locator('input[name="confirm"]').check();
  await templateRow.getByRole("button", { name: "Crear borradores" }).click();
  await expect(page.getByRole("status")).toContainText("Cambio guardado");
});

test("reunión: crea borrador y cancela conservando historial", async ({
  page,
}, info) => {
  await login(page);
  await page.goto("/cronograma/nueva");
  const title = `Reunión ${info.project.name}-${Date.now()}`;
  await startBlankMeeting(page, freeDate(2));
  await page.locator('input[name="title"]').fill(title);
  await page.getByRole("button", { name: "Crear borrador" }).click();
  await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}(\?creada=1)?$/);
  // Search by title: parallel specs fill the first page (25 rows) with
  // earlier drafts, so this meeting may sit on a later page.
  await page.goto(`/cronograma?q=${encodeURIComponent(title)}`);
  const row = page
    .locator("li")
    .filter({ has: page.getByRole("heading", { name: title }) });
  await expect(row).toContainText("Borrador");
  await row.locator("summary[aria-label^='Más acciones']").click();
  await row.getByRole("button", { name: "Cancelar reunión" }).click();
  await page
    .getByRole("alertdialog", { name: "¿Cancelar esta reunión?" })
    .getByRole("button", { name: "Cancelar reunión", exact: true })
    .click();
  await expect(page).toHaveURL(/\/cronograma\?cancelled=1$/);
  await expect(row).toHaveCount(0);
  await page.goto(`/cronograma?view=history&q=${encodeURIComponent(title)}`);
  await expect(row).toContainText("Cancelada");
});

test("edición parcial: notas, campos y enlaces no exponen otros bloques", async ({
  page,
}, info) => {
  await login(page);
  const suffix = `${info.project.name}-${Date.now()}`;
  const teamName = `Equipo notas ${suffix}`;
  await page.goto("/personas?view=equipos");
  await createTeamOnly(page, teamName);

  await page
    .getByRole("navigation", { name: "Secciones de personas y equipos" })
    .getByRole("link", { name: "Personas", exact: true })
    .click();
  // «Equipos» has the same button: wait for the list, or its sheet is lost.
  await expect(
    page.getByRole("searchbox", { name: "Buscar persona", exact: true }),
  ).toBeVisible();
  const personName = `Responsable ${suffix}`;
  await page
    .getByRole("button", { name: "Agregar persona", exact: true })
    .click();
  const addPerson = page.getByRole("dialog", {
    name: "Agregar persona",
    exact: true,
  });
  await addPerson
    .getByRole("button", { name: /^Cargar con todos los datos/ })
    .click();
  await addPerson.locator('input[name="firstName"]').fill(personName);
  await addPerson.locator('input[name="lastName"]').fill("Ficticio");
  await addPerson
    .getByRole("button", { name: "Guardar persona", exact: true })
    .click();
  await expect(addPerson.getByRole("status")).toContainText("guardados");
  await addPerson.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Secciones de personas y equipos" })
    .getByRole("link", { name: "Equipos", exact: true })
    .click();
  await page.getByRole("link", { name: `Ver equipo ${teamName}` }).click();
  const team = page.getByRole("region", {
    name: `Equipo ${teamName}`,
    exact: true,
  });
  await addMember(page, team, `${personName} Ficticio`);

  // Own fields are defined only in Ajustes: a type that brings one.
  const typeName = `Tipo con guion ${suffix}`;
  execFileSync("psql", [
    process.env.E2E_DB_URL!,
    "-v",
    "ON_ERROR_STOP=1",
    "-qAt",
    "-c",
    `insert into public.block_types(org_id,name,field_schema_json) select org_id,'${typeName}','[{"key":"guion_url","label":"Guion del equipo","type":"url","required":false}]' from public.teams where name='${teamName}'`,
  ]);
  await page.goto("/cronograma/nueva");
  await startBlankMeeting(page, freeDate(3));
  await page.locator('input[name="title"]').fill(`Reunión notas ${suffix}`);
  await page.getByRole("button", { name: "Crear borrador" }).click();
  await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}(\?creada=1)?$/);
  const meetingId = new URL(page.url()).pathname.split("/").pop();
  await addActivity(page, typeName);
  // En mobile el panel de detalle vive dentro de la hoja «Editar actividad».
  await openMobileEdit(page);
  await page
    .getByRole("combobox", { name: "Equipo principal" })
    .selectOption({ label: teamName });
  const teamId = await page
    .getByRole("combobox", { name: "Equipo principal" })
    .inputValue();
  await (await privateNote(page)).fill("Nota de mi equipo");
  // Advanced fields live in the activity's «Más» tab.
  await page
    .getByRole("navigation", { name: "Secciones de la actividad" })
    .getByRole("button", { name: "Más", exact: true })
    .click();
  await page.locator(".advanced-fields > summary").click();
  await page
    .getByRole("textbox", { name: "Guion del equipo" })
    .fill("https://example.invalid/guion");
  await addActivity(page);
  // The new activity is added at the end but the first one stays selected.
  // In mobile the sheet of the new activity is already open. `openMobileEdit`
  // would reselect the first block, so pick the second one by hand.
  if (
    !(await page
      .getByRole("button", { name: "Guardar actividad", exact: true })
      .isVisible())
  )
    await page.locator(".block-select").nth(1).click();
  // The «Más» tab chosen above stays on: the note lives in «Datos».
  await page
    .getByRole("navigation", { name: "Secciones de la actividad" })
    .getByRole("button", { name: "Datos", exact: true })
    .click();
  // Its «+ Nota para Coordinación» shows only on an activity without a note, so the fill
  // cannot land on the first one (whose note is open).
  await expect(
    page.getByRole("button", { name: "+ Nota para Coordinación", exact: true }),
  ).toBeVisible();
  await (await privateNote(page)).fill("Nota oculta de otro bloque");
  // A previous save toast can still be on screen: wait for this save's server action.
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === `/cronograma/${meetingId}`,
  );
  // En mobile el «Guardar actividad» de la hoja es el guardado real; en
  // escritorio lo dispara el botón de la barra.
  await finishMobileEdit(page);
  // Sin botón: el borrador se guarda solo a los 4 s y la barra dice «Guardado».
  await expect(page.locator(".editor-save-status")).toHaveText("Guardado", {
    timeout: 20_000,
  });
  expect((await saved).ok()).toBe(true);

  await page.goto(`/cronograma/${meetingId}/equipos/${teamId}`);
  await expect(
    page.getByRole("heading", { name: /^Contenido · / }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Nota para el equipo" }),
  ).toHaveValue("Nota de mi equipo");
  await expect(
    page.getByRole("textbox", { name: "Guion del equipo" }),
  ).toHaveValue("https://example.invalid/guion");
  await expect(page.getByText("Nota oculta de otro bloque")).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Nota para el equipo" })
    .fill("Nota editada de mi equipo");
  await page.getByRole("button", { name: "Guardar nota" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Nota guardada en borrador",
  );
  await expect(
    page.getByRole("textbox", { name: "Nota para el equipo" }),
  ).toHaveValue("Nota editada de mi equipo");
  await page
    .getByRole("textbox", { name: "Guion del equipo" })
    .fill("https://example.invalid/nuevo");
  await page.getByRole("button", { name: "Guardar campos" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Campos guardados en borrador",
  );
  await expect(
    page.getByRole("textbox", { name: "Guion del equipo" }),
  ).toHaveValue("https://example.invalid/nuevo");
  await page.getByText("+ Enlace", { exact: true }).click();
  await page
    .getByRole("textbox", { name: "Nombre del enlace" })
    .fill("Plan del equipo");
  await page
    .getByRole("textbox", { name: "Enlace", exact: true })
    .fill("https://example.invalid/plan");
  await page.getByRole("button", { name: "Agregar enlace" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Enlace agregado al borrador",
  );
  await expect(
    page.getByRole("link", { name: "Plan del equipo" }),
  ).toHaveAttribute("href", "https://example.invalid/plan");
  await page.getByText("Quitar Plan del equipo").click();
  await page.getByRole("button", { name: "Confirmar quitar enlace" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Recurso desvinculado del borrador",
  );
  await expect(page.getByRole("link", { name: "Plan del equipo" })).toHaveCount(
    0,
  );
  await page.getByText("+ Persona", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "Persona del equipo" })
    .selectOption({ label: `${personName} Ficticio` });
  await page
    .getByRole("button", { name: "Agregar responsable del equipo" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Responsables actualizados en borrador",
  );
  const assignments = page.getByRole("region", {
    name: "Responsables del equipo",
  });
  await expect(assignments).toContainText(`${personName} Ficticio`);
  await expect(assignments).toContainText("Pendiente");
  await assignments.getByText(`Quitar ${personName} Ficticio`).click();
  await assignments
    .getByRole("button", { name: "Confirmar quitar responsable" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Responsables actualizados en borrador",
  );
  await expect(assignments).toContainText("Sin responsables.");
});

test("confirmaciones: lote por persona, rechazo individual e historial sin sobrescribir respuesta obsoleta", async ({
  page,
}, info) => {
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const auth = await client.auth.signInWithPassword({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
  });
  expect(auth.error).toBeNull();
  const membership = await client
    .from("memberships")
    .select("org_id")
    .eq("user_id", auth.data.user!.id)
    .eq("status", "approved")
    .single();
  expect(membership.error).toBeNull();
  const orgId = membership.data!.org_id;
  const name = `Persona confirmación ${info.project.name}-${Date.now()}`;
  const person = await client
    .from("people")
    .insert({ org_id: orgId, first_name: name, last_name: "Ficticia" })
    .select("id")
    .single();
  expect(person.error).toBeNull();
  const blocks = ["Primer rol ficticio", "Segundo rol ficticio"].map(
    (title) => ({
      ...emptyBlock(title),
      responsibles: [
        {
          assignmentId: null,
          personId: person.data!.id,
          teamId: null,
          roleId: null,
        },
      ],
    }),
  );
  const metadata = {
    title: `Confirmaciones ${info.project.name}-${person.data!.id}`,
    // Its own day: the calendar shows two chips and folds the rest in «+N más».
    date: "2029-11-13",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await client.rpc("create_editor_meeting", {
    p_org: orgId,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  const meeting = snapshotSchema.parse(created.data);
  const published = await client.rpc("publish_editor_snapshot", {
    p_meeting: meeting.meetingId,
    p_expected_version: meeting.version,
    p_metadata: metadata,
    p_blocks: blocks,
  });
  expect(published.error).toBeNull();
  await login(page);
  const url = `/cronograma/${meeting.meetingId}/personas?ver=todos`;
  await page.goto(url);
  // Each person opens in a sheet with every place and its own answer.
  const openPerson = (on: typeof page) =>
    on
      .getByRole("button", { name: new RegExp(`^${name} Ficticia`) })
      .first()
      .click();
  const group = page.getByRole("dialog", { name: `${name} Ficticia` });
  await openPerson(page);
  await expect(group).toBeVisible();
  await group
    .getByRole("button", { name: "Confirmar los 2 pendientes", exact: true })
    .click();
  await page.getByRole("button", { name: "Sí, confirmo", exact: true }).click();
  await expect(group.getByRole("status")).toContainText("Respuesta guardada");
  await expect(group.locator(".place-head .st")).toHaveText([
    /Confirmado/,
    /Confirmado/,
  ]);
  const stale = await page.context().newPage();
  await stale.goto(url);
  await openPerson(stale);
  const place = (title: string) =>
    group.locator(".place-list > li").filter({
      has: page.getByRole("heading", { name: title }),
    });
  const first = place("Primer rol ficticio");
  const state = (title: string) => place(title).locator(".place-head .st");
  // «No puede» asks to confirm in place, with no reason.
  await first.getByText("Más opciones", { exact: true }).click();
  await first.getByRole("button", { name: "No puede", exact: true }).click();
  await page.getByRole("button", { name: "Sí, confirmo", exact: true }).click();
  await expect(state("Primer rol ficticio")).toHaveText("No puede");
  await expect(state("Segundo rol ficticio")).toContainText("Confirmado");
  await stale.getByText("Más opciones", { exact: true }).first().click();
  await stale
    .getByRole("button", { name: "Volver a pendiente", exact: true })
    .first()
    .click();
  // The sheet covers the page: the conflict is said inside it.
  await expect(
    stale.getByRole("dialog").locator("p.error[role=alert]"),
  ).toContainText("La reunión cambió");
  await page.goto(url);
  await openPerson(page);
  await expect(state("Primer rol ficticio")).toHaveText("No puede");
  await expect(state("Segundo rol ficticio")).toContainText("Confirmado");
  await expect(first).not.toContainText("Motivo");
  await first.getByText("Más opciones", { exact: true }).click();
  const history = first.locator("details details", {
    hasText: "Historial de respuestas",
  });
  await history.locator("summary").click();
  await expect(history).toContainText("antes: Confirmado");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await stale.close();
  await page.goto("/calendario?month=2029-11");
  await expect(
    page.getByRole("heading", { name: "noviembre de 2029" }),
  ).toBeVisible();
  // The day button's accessible name carries the day's meetings.
  const day13 = page.getByRole("button", {
    name: /^Ver reuniones del 13 de noviembre(:|$)/,
  });
  if (info.project.name === "desktop-auth") {
    // Desktop cells draw one-line chips; the link lives in the day panel.
    await expect(day13).toHaveAccessibleName(
      new RegExp(`${metadata.title}[^;]*Sin puestos requeridos`),
    );
    await expect(
      page
        .locator('section.calendar-day[aria-label="2029-11-13"] .calendar-chip')
        .filter({ hasText: metadata.title }),
    ).toBeVisible();
  } else {
    await expect(
      page.locator(
        'section.calendar-day[aria-label="2029-11-13"] .calendar-day-dots',
      ),
    ).toBeVisible();
    expect(
      await page
        .locator(".calendar-grid")
        .evaluate((el) => el.getBoundingClientRect().height),
    ).toBeLessThan(700);
  }
  await day13.click();
  await expect(
    page.getByRole("region", { name: "Reuniones del día" }),
  ).toContainText(metadata.title);
  await expect(
    page.getByRole("region", { name: "Reuniones del día" }),
  ).toContainText("10:00");
  await expect(
    page
      .getByRole("region", { name: "Reuniones del día" })
      .getByRole("link", { name: new RegExp(metadata.title) }),
  ).toHaveAttribute(
    "href",
    `/cronograma/${meeting.meetingId}/ver?volver=calendario-dia`,
  );
  await page.screenshot({
    path: `/tmp/crono-calendar-${info.project.name}.png`,
    fullPage: true,
  });
  await page
    .getByRole("button", {
      name: "Ver reuniones del 1 de noviembre",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Ver reuniones del 1 de noviembre",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("link", { name: "Mes siguiente" }),
  ).toHaveAttribute("href", "/calendario?month=2029-12");
  // DECISIONS 10/12/2026: «Calendario / Lista» at the top of «Reuniones».
  const views = page.getByRole("navigation", { name: "Vista de reuniones" });
  // The chosen month survives the switch to «Lista» (#368, L4).
  await expect(views.getByRole("link", { name: "Lista" })).toHaveAttribute(
    "href",
    "/cronograma?month=2029-11",
  );
  await expect(views.getByRole("link", { name: "Calendario" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("Sprint 3: puestos, reemplazos, conflictos, matriz y sesiones de integrante/responsable", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(180_000);
  const { execFileSync } = await import("node:child_process");
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const auth = await client.auth.signInWithPassword({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
  });
  expect(auth.error).toBeNull();
  const membership = await client
    .from("memberships")
    .select("org_id")
    .eq("user_id", auth.data.user!.id)
    .single();
  expect(membership.error).toBeNull();
  const org = membership.data!.org_id;
  const suffix = `${info.project.name}-${Date.now()}`;
  const team = await client
    .from("teams")
    .insert({ org_id: org, name: `Equipo puestos ${suffix}` })
    .select("id")
    .single();
  expect(team.error).toBeNull();
  const role = await client
    .from("roles")
    .insert({ org_id: org, team_id: team.data!.id, name: `Operador ${suffix}` })
    .select("id")
    .single();
  expect(role.error).toBeNull();
  const people = await client
    .from("people")
    .insert([
      {
        org_id: org,
        first_name: `Integrante ${suffix}`,
        last_name: "Ficticio",
      },
      { org_id: org, first_name: `Reemplazo ${suffix}`, last_name: "Ficticio" },
    ])
    .select("id,first_name");
  expect(people.error).toBeNull();
  const [person, replacement] = people.data!;
  expect(
    (
      await client.from("team_memberships").insert(
        people.data!.map((p) => ({
          org_id: org,
          team_id: team.data!.id,
          person_id: p.id,
        })),
      )
    ).error,
  ).toBeNull();
  const metadata = {
    title: `Puestos ${suffix}`,
    date: "2029-03-18",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await client.rpc("create_editor_meeting", {
    p_org: org,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  let meeting = snapshotSchema.parse(created.data);
  const block = {
    ...emptyBlock("Actividad de prueba"),
    durationSeconds: 600,
    responsibles: [
      {
        personId: person.id,
        teamId: team.data!.id,
        roleId: role.data!.id,
        assignmentId: null,
      },
    ],
    subactivities: [
      {
        clientKey: crypto.randomUUID(),
        title: "Paralela",
        teamId: team.data!.id,
        personId: person.id,
        offsetSeconds: 0,
        durationSeconds: 300,
        notes: "",
        fieldSchema: [],
        customFields: {},
      },
    ],
  };
  const published = await client.rpc("publish_editor_snapshot", {
    p_meeting: meeting.meetingId,
    p_expected_version: meeting.version,
    p_metadata: metadata,
    p_blocks: [block],
  });
  expect(published.error).toBeNull();
  meeting = snapshotSchema.parse(published.data);
  await login(page);
  await page.goto(`/cronograma/${meeting.meetingId}/personas`);
  // Desde T4a el bloque viene plegado y, desde la tanda 3 del plan UI/UX, es una
  // fila de la lista («Choques de horario» en negrita, sin encabezado): se abre desde ella.
  const overlapsRow = page
    .locator("summary")
    .filter({ hasText: /^\s*Choques de horario/ })
    .first();
  await expect(overlapsRow).toBeVisible();
  await overlapsRow.click();
  // La excepción vive en un desplegable «Dejarlo así, con motivo».
  await page.getByText("Dejarlo así, con motivo").first().click();
  const exception = page
    .locator("form")
    .filter({ has: page.locator('textarea[name="reason"]') })
    .first();
  await exception
    .locator("textarea")
    .fill("Actividad compatible supervisada para prueba");
  await exception.getByRole("button", { name: "Registrar excepción" }).click();
  await expect(
    page.getByText("Excepción registrada:", { exact: false }),
  ).toBeVisible();
  // Los equipos vienen plegados: abrir el de esta prueba.
  const teamRow = page
    .locator("details.team-fold")
    .filter({ hasText: `Equipo puestos ${suffix}` });
  const openTeam = () =>
    teamRow.evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await openTeam();
  const add = teamRow
    .locator("details")
    .filter({
      has: page.locator("summary", { hasText: "Agregar puestos" }),
    })
    .last();
  await add.locator("summary", { hasText: "Agregar puestos" }).click();
  await add.locator('select[name="roleId"]').selectOption(role.data!.id);
  await add.locator('select[name="priority"]').selectOption("critical");
  await add
    .getByRole("button", { name: "Agregar puestos", exact: true })
    .click();
  const position = teamRow
    .locator('li[id^="puesto-"]')
    .filter({ hasText: `Operador ${suffix}` });
  await expect(position).toContainText("Sin asignar · Crítico");
  // «Asignar» abre una hoja de detalle (diálogo).
  await position.getByRole("button", { name: "Asignar", exact: true }).click();
  const assignSheet = page.getByRole("dialog", { name: /^Asignar/ });
  await assignSheet
    .locator(`input[name="personId"][value="${person.id}"]`)
    .check();
  await assignSheet.locator('button[name="ack"]').click();
  await expect(position).toContainText("Pendiente");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const identities = [];
  for (const kind of ["member", "leader"]) {
    const address = `e2e-${kind}-${suffix}@cronounidos.invalid`;
    const user = await service.auth.admin.createUser({
      email: address,
      password: process.env.E2E_TEST_PASSWORD!,
      email_confirm: true,
    });
    expect(user.error).toBeNull();
    const userId = user.data.user!.id;
    identities.push({ kind, address, id: userId });
    expect(
      [org, userId, person.id, team.data!.id].every((id) =>
        /^[0-9a-f-]{36}$/i.test(id),
      ),
    ).toBe(true);
    execFileSync(
      "psql",
      [
        process.env.E2E_DB_URL!,
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
        "-c",
        `begin;update public.profiles set approved_at=now(),profile_completed_at=now(),org_id='${org}',person_id=${kind === "member" ? `'${person.id}'` : "null"} where user_id='${userId}';insert into public.memberships(org_id,user_id,status) values('${org}','${userId}','approved');${kind === "leader" ? `insert into public.permission_grants(org_id,subject_user_id,team_id,permission) values('${org}','${userId}','${team.data!.id}','assign'),('${org}','${userId}','${team.data!.id}','read_people'),('${org}','${userId}','${team.data!.id}','confirm');` : ""}commit;`,
      ],
      { stdio: "pipe" },
    );
  }
  for (const identity of identities) {
    const context = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      viewport: page.viewportSize()!,
    });
    try {
      const tab = await context.newPage();
      await tab.goto("/ingresar");
      await tab
        .getByRole("textbox", { name: "Correo electrónico" })
        .fill(identity.address);
      await tab
        .getByRole("textbox", { name: "Contraseña" })
        .fill(process.env.E2E_TEST_PASSWORD!);
      await tab.getByRole("button", { name: "Ingresar", exact: true }).click();
      await expect(tab).toHaveURL(/\/inicio$/);
      await tab.goto(`/confirmaciones?meeting=${meeting.meetingId}`);
      // The member answers; the leader then finds nobody left to respond.
      if (identity.kind === "member") {
        // Quien solo responde por sí mismo ya no ve «Confirmaciones»: esa
        // pantalla lo manda a la Bandeja (confirmaciones/page.tsx:88-97),
        // donde la tarjeta usa «request-actions» en vez de «person-actions».
        await expect(tab).toHaveURL(/\/bandeja\?.*tab=responder/);
        const card = tab.getByRole("region", {
          name: `Asignaciones en ${metadata.title}`,
        });
        await expect(card).toBeVisible();
        // E18 T14: the meeting post and each activity are answered on their
        // own row; with two rows the card has no answer button of its own.
        const rowOf = (activity: string) =>
          card.getByRole("listitem").filter({ hasText: activity });
        const confirmRow = async (activity: string) => {
          await rowOf(activity)
            .getByRole("button", { name: "Confirmar", exact: true })
            .click();
          await tab
            .getByRole("button", { name: "Sí, confirmo", exact: true })
            .click();
          await expect(tab.getByRole("status")).toContainText(
            "Respuestas guardadas.",
          );
          await expect(
            rowOf(activity).getByRole("button", {
              name: "Estado actual: Confirmado",
            }),
          ).toBeVisible();
        };
        await confirmRow("Puesto de la reunión");
        // Confirming the post must not answer the activity.
        await expect(
          rowOf("Actividad de prueba").getByRole("button", {
            name: "Confirmar",
            exact: true,
          }),
        ).toBeVisible();
        await confirmRow("Actividad de prueba");
        // Las dos filas quedan confirmadas y la tarjeta pasa a «Ya respondidas».
        await expect(
          card.getByRole("button", { name: "Estado actual: Confirmado" }),
        ).toHaveCount(2);
      } else {
        // Quien gestiona responde por otras personas desde «Personas».
        await tab.goto(`/cronograma/${meeting.meetingId}/personas`);
        await expect(tab.getByText("Todo confirmado.")).toBeVisible();
      }
      await tab.goto(`/cronograma/${meeting.meetingId}/personas`);
      if (identity.kind === "member")
        await expect(
          // Desde el 04/11/2026 la ruta sin permiso responde el 404 unificado.
          tab.getByRole("heading", {
            name: /^No encontramos esta (página|reunión)$/,
          }),
        ).toBeVisible();
      else {
        await expect(
          tab
            .locator("summary")
            .filter({ hasText: /^\s*Choques de horario/ })
            .first(),
        ).toBeVisible();
        await expect(
          tab.locator("summary", { hasText: "Agregar puestos" }),
        ).toHaveCount(0);
      }
      await tab.goto("/personas?view=invitaciones");
      await expect(
        tab.getByRole("heading", {
          name: /^(Personas y equipos|No encontramos esta página)$/,
          level: 1,
        }),
      ).toBeVisible();
      for (const hidden of ["Por aprobar", "Invitaciones"])
        await expect(
          tab
            .getByRole("navigation", {
              name: "Secciones de personas y equipos",
            })
            .getByRole("link", { name: hidden, exact: true }),
        ).toHaveCount(0);
      await expect(
        tab
          .locator(".directory")
          .getByText(/Cuenta aprobada|Cuenta pendiente|Sin cuenta vinculada/),
      ).toHaveCount(0);
    } finally {
      await context.close();
    }
  }
  await page.reload();
  await openTeam();
  // La persona se abre desde su puesto; Reemplazar sigue en la misma hoja.
  await position.getByRole("button").first().click();
  const postPlace = page
    .getByRole("dialog")
    .locator(".place-list > li")
    .filter({ hasText: "Puesto de la reunión" });
  await postPlace
    .getByRole("button", { name: "Reemplazar", exact: true })
    .click();
  const replaceSheet = page.getByRole("dialog", { name: /^Reemplazar/ });
  await replaceSheet
    .locator(`input[name="personId"][value="${replacement.id}"]`)
    .check();
  await replaceSheet.locator('button[name="ack"]').click();
  await expect(position).toContainText(`${replacement.first_name} Ficticio`);
  await expect(position).toContainText("Pendiente");
  await page.goto(`/cronograma/${meeting.meetingId}/personas`);
  await openTeam();
  await position.getByRole("button").first().click();
  await postPlace.getByText("Más opciones", { exact: true }).click();
  await postPlace
    .getByRole("button", { name: "Historial de personas", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: /^Historial de personas/ }),
  ).toContainText("Confirmado · Reemplazado");
  const emptyMeeting = await client.rpc("create_editor_meeting", {
    p_org: org,
    p_metadata: {
      ...metadata,
      title: `Sin puestos ${suffix}`,
      date: "2029-03-19",
    },
    p_template: null,
  });
  expect(emptyMeeting.error).toBeNull();
  await page.goto("/cobertura?month=2029-03");
  // The month table is folded under «Ver el mes en tabla».
  await page.getByText("Ver el mes en tabla", { exact: true }).click();
  if (info.project.name.startsWith("mobile")) {
    const chooser = page.getByLabel("Reunión", { exact: true });
    await chooser.selectOption(meeting.meetingId);
    await expect(
      page.getByRole("region", {
        name: "Cobertura de la reunión seleccionada",
      }),
    ).toContainText(`Operador ${suffix}`);
    await chooser.selectOption(
      snapshotSchema.parse(emptyMeeting.data).meetingId,
    );
    await expect(
      page.getByRole("region", {
        name: "Cobertura de la reunión seleccionada",
      }),
    ).toContainText("Sin puestos");
    await chooser.selectOption(meeting.meetingId);
  } else {
    await expect(
      page.getByRole("region", {
        name: "Cobertura por equipo, puesto y reunión",
      }),
    ).toBeVisible();
    await expect(page.locator(".coverage-desktop")).toContainText(
      `Operador ${suffix}`,
    );
  }
  await expect(page.getByLabel("Referencias de cobertura")).toContainText(
    "≥90% y críticos confirmados",
  );
  await expect(
    page.getByRole("heading", { name: "Reuniones", exact: true, level: 1 }),
  ).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `/tmp/crono-matrix-${info.project.name}.png`,
    fullPage: true,
  });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({
    path: `/tmp/crono-matrix-${info.project.name}-dark.png`,
    fullPage: true,
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/calendario?month=2029-03");
  // The day's «+» is revealed by keyboard focus on phones.
  const addDay = page.getByRole("link", {
    name: "Crear reunión el 2029-03-01",
    exact: true,
  });
  await addDay.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('input[name="date"]')).toHaveValue("2029-03-01");
});

test("en vivo: dos dispositivos sincronizan, recuperan desconexión y cierran explícitamente", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(60000);
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const auth = await client.auth.signInWithPassword({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
  });
  expect(auth.error).toBeNull();
  const membership = await client
    .from("memberships")
    .select("org_id")
    .eq("user_id", auth.data.user!.id)
    .single();
  expect(membership.error).toBeNull();
  const metadata = {
    title: `En vivo ${info.project.name}`,
    date: "2029-10-20",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await client.rpc("create_editor_meeting", {
    p_org: membership.data!.org_id,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  const meeting = snapshotSchema.parse(created.data);
  const published = await client.rpc("publish_editor_snapshot", {
    p_meeting: meeting.meetingId,
    p_expected_version: meeting.version,
    p_metadata: metadata,
    p_blocks: ["Primera en vivo", "Segunda en vivo", "Tercera en vivo"].map(
      (name) => ({
        ...emptyBlock(name),
        durationSeconds: 600,
        notes: "Texto privado fuera de la consola",
      }),
    ),
  });
  expect(published.error).toBeNull();
  await login(page);
  await page.goto(`/en-vivo/${meeting.meetingId}`);
  // La píldora dice «En línea» (`data-state="live"`) solo con realtime
  // confirmado; el respaldo es «Actualización cada 10 s» (`polling`). Se exige
  // `live`: aceptar también `polling` ocultaría que el WebSocket no se ejerce.
  const liveSync = page.locator(".live-sync");
  await expect(liveSync).toHaveAttribute("data-state", "live");
  await expect(liveSync).not.toContainText("Sin conexión");
  const other = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    storageState: await page.context().storageState(),
    viewport: page.viewportSize()!,
  });
  const realtimePackets: unknown[] = [];
  try {
    const second = await other.newPage();
    let realtimeChanges = 0;
    second.on("websocket", (socket) =>
      socket.on("framereceived", (frame) => {
        try {
          const packet = JSON.parse(String(frame.payload));
          const event = Array.isArray(packet) ? packet[3] : packet.event;
          const payload = Array.isArray(packet) ? packet[4] : packet.payload;
          if (realtimePackets.length < 50)
            realtimePackets.push({
              event,
              payloadKeys: Object.keys(payload ?? {}),
              dataKeys: Object.keys(payload?.data ?? {}),
              recordKeys: Object.keys(payload?.data?.record ?? {}),
              recordMeeting: payload?.data?.record?.meeting_id,
              system:
                event === "system"
                  ? {
                      status: payload.status,
                      message: payload.message,
                      extension: payload.extension,
                    }
                  : undefined,
            });
          if (
            event === "postgres_changes" &&
            payload?.data?.record?.meeting_id === meeting.meetingId
          )
            realtimeChanges++;
        } catch {
          /* Heartbeats and non-JSON frames are not business changes. */
        }
      }),
    );
    await second.goto(`/en-vivo/${meeting.meetingId}`);
    await expect(second.locator(".live-sync")).toHaveAttribute(
      "data-state",
      "live",
    );
    await page
      .getByRole("button", { name: "Iniciar reunión", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Confirmar inicio", exact: true })
      .click();
    await expect(
      page
        .getByRole("region", { name: "Actividad en curso" })
        .getByRole("heading", { name: "Primera en vivo", exact: true }),
    ).toBeVisible();
    // Prove an actual business WebSocket frame: the change has to arrive over
    // Realtime, not through the 10 s polling fallback.
    await expect
      .poll(() => realtimeChanges, { timeout: 20000 })
      .toBeGreaterThan(0);
    await expect(
      second
        .getByRole("region", { name: "Actividad en curso" })
        .getByRole("heading", { name: "Primera en vivo", exact: true }),
    ).toBeVisible({ timeout: 25000 });
    const stale = await client.rpc("transition_live", {
      p_meeting: meeting.meetingId,
      p_version: 0,
      p_request: crypto.randomUUID(),
      p_command: "next",
    });
    expect(stale.error?.message).toContain("version conflict");
    // Live reads go browser→Supabase RPC (not a Vercel server action).
    // Hold a successful read until AFTER the offline event. A late response must
    // not re-enable operation controls on a disconnected device.
    let releaseRead!: () => void;
    const heldRead = new Promise<void>((resolve) => {
      releaseRead = resolve;
    });
    let readReady!: () => void;
    const ready = new Promise<void>((resolve) => {
      readReady = resolve;
    });
    let intercepted = false;
    // The console reads everything in one call (get_live_state).
    await page.route(`**/rest/v1/rpc/get_live_state`, async (route) => {
      if (route.request().method() !== "POST" || intercepted)
        return route.continue();
      intercepted = true;
      const response = await route.fetch();
      // Materialize Flight bytes before releasing: the APIResponse stream/encoding
      // must not keep the browser response unfinished on Linux Chromium.
      const body = await response.body();
      const headers = Object.fromEntries(
        Object.entries(response.headers()).filter(
          ([key]) =>
            ![
              "content-encoding",
              "content-length",
              "transfer-encoding",
            ].includes(key.toLowerCase()),
        ),
      );
      readReady();
      await heldRead;
      await route.fulfill({ status: response.status(), headers, body });
    });
    await openMore(page);
    await page
      .getByRole("menuitem", { name: "Sincronizar ahora", exact: true })
      .click();
    await ready;
    // Deliver the late action over a healthy transport while reproducing the
    // browser's offline state/event. Chromium may cancel a paused network request
    // on setOffline(), making a transport-held response nondeterministic in CI.
    // The genuine network disconnect is exercised separately immediately below.
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", {
        configurable: true,
        value: false,
      });
      window.dispatchEvent(new Event("offline"));
    });
    await expect(page.locator(".live-sync")).toContainText("Sin conexión");
    const delayedRead = page.waitForResponse(
      (response) =>
        response.url().endsWith("/rest/v1/rpc/get_live_state") &&
        response.request().method() === "POST",
    );
    releaseRead();
    await (await delayedRead).finished();
    // Let React consume the action response, rather than assert the pre-response state.
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await expect(
      page.getByRole("button", {
        // Sin conexión el control de operación se reemplaza por «Esperando
        // conexión…» ya deshabilitado (live-console.tsx:1867).
        name: /^(Finalizar y avanzar|Siguiente: .+|Esperando conexión…)$/,
      }),
    ).toBeDisabled();
    await expect(page.locator(".live-sync")).toContainText("Sin conexión");
    await page.unroute(`**/rest/v1/rpc/get_live_state`);
    await page.context().setOffline(true);
    await page.evaluate(() => Reflect.deleteProperty(navigator, "onLine"));
    await expect(page.locator(".live-sync")).toContainText("Sin conexión");
    await expect(
      page.getByRole("button", {
        name: /^(Finalizar y avanzar|Siguiente: .+|Esperando conexión…)$/,
      }),
    ).toBeDisabled();
    await second
      .getByRole("button", { name: /^(Finalizar y avanzar|Siguiente: .+)$/ })
      .click();
    await expect(
      second
        .getByRole("region", { name: "Actividad en curso" })
        .getByRole("heading", { name: "Segunda en vivo", exact: true }),
    ).toBeVisible();
    await page.context().setOffline(false);
    await expect(
      page
        .getByRole("region", { name: "Actividad en curso" })
        .getByRole("heading", { name: "Segunda en vivo", exact: true }),
    ).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(await page.locator("body").innerText()).not.toContain(
      "Texto privado",
    );
    await openMore(page);
    await page
      .getByRole("menuitem", { name: "Cerrar reunión", exact: true })
      .click();
    await page
      .getByRole("checkbox", {
        name: "Entiendo que es definitivo",
      })
      .check();
    await page
      .getByRole("button", {
        name: "Cerrar reunión definitivamente",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Reunión cerrada", exact: true }),
    ).toBeVisible();
    await expect(
      second.getByRole("heading", { name: "Reunión cerrada", exact: true }),
    ).toBeVisible();
    // Desde el 04/11 el bloque no ejecutado lo dice en su estado y en «Real».
    await expect(page.getByText("No ejecutada", { exact: true })).toHaveCount(
      2,
    );
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Reunión cerrada", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Iniciar reunión", exact: true }),
    ).toHaveCount(0);
    await page.screenshot({
      path: `/tmp/crono-live-${info.project.name}.png`,
      fullPage: true,
    });
    // 22/12/2026: the closed console leads to Cierre (on a phone neither
    // «Reunión» nor the bottom bar is drawn there).
    await page.getByRole("link", { name: "Ir al cierre", exact: true }).click();
    await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}\/cierre/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  } finally {
    await info.attach("realtime-packet-metadata", {
      body: JSON.stringify(realtimePackets),
      contentType: "application/json",
    });
    await page.context().setOffline(false);
    await other.close();
  }
});

test("listado: próximas, historial, búsqueda literal y paginación sin perder filtros", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const signed = await client.auth.signInWithPassword({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
  });
  expect(signed.error).toBeNull();
  const org = await client
    .from("organizations")
    .select("id")
    .eq("slug", "crono-e2e")
    .single();
  expect(org.error).toBeNull();
  const prefix = `Listado UI % ${info.project.name}-${Date.now()}`;
  const future = new Date(Date.now() + 30 * 86400000)
    .toISOString()
    .slice(0, 10);
  for (let i = 0; i < 29; i++) {
    const response = await client.rpc("create_editor_meeting", {
      p_org: org.data!.id,
      p_metadata: {
        title: `${prefix} ${String(i).padStart(2, "0")}`,
        date: i > 0 && i < 27 ? future : "2020-01-01",
        startLocalTime: "10:00",
        timezone: "America/Argentina/Buenos_Aires",
        meetingTypeId: null,
        seriesId: null,
      },
      p_template: null,
    });
    expect(response.error).toBeNull();
    if (i === 0) {
      const meeting = snapshotSchema.parse(response.data);
      const revised = await client.rpc("save_editor_snapshot", {
        p_meeting: meeting.meetingId,
        p_expected_version: meeting.version,
        p_metadata: {
          ...meeting.metadata,
          title: `${prefix} revisado`,
          date: future,
        },
        p_blocks: [],
      });
      expect(revised.error).toBeNull();
    }
  }
  await login(page);
  await page.goto(`/cronograma?q=${encodeURIComponent(prefix)}&status=draft`);
  const list = page.getByRole("region", { name: "Listado de reuniones" });
  await expect(list.locator(".member-list > li")).toHaveCount(25);
  await page
    .getByRole("link", { name: "Página siguiente", exact: true })
    .click();
  await expect(list.locator(".member-list > li")).toHaveCount(2);
  expect(new URL(page.url()).searchParams.get("q")).toBe(prefix);
  expect(new URL(page.url()).searchParams.get("status")).toBe("draft");
  await page
    .getByRole("navigation", { name: "Qué reuniones ver" })
    .getByRole("link", { name: "Historial", exact: true })
    .click();
  await expect(list.locator(".member-list > li")).toHaveCount(2);
  await expect(page).toHaveURL(/view=history/);
  // Changing period goes back to page 1; one page shows no pager.
  expect(new URL(page.url()).searchParams.get("page")).toBeNull();
  await expect(
    page.getByRole("navigation", { name: "Paginación de reuniones" }),
  ).toHaveCount(0);
  await client.auth.signOut();
});

test("new meeting: usual meeting fills its time and survives a rejected submit", async ({
  page,
}, info) => {
  const baseName = `Habitual ${info.project.name}-${Date.now()}`;
  const sql = (command: string) =>
    execFileSync(
      "psql",
      [process.env.E2E_DB_URL!, "-v", "ON_ERROR_STOP=1", "-qAt", "-c", command],
      { encoding: "utf8" },
    ).trim();
  const baseId = sql(
    `insert into public.meeting_bases(org_id,name,weekdays,start_local_time) select p.org_id,'${baseName}','{0}','20:30' from public.profiles p join auth.users u on u.id=p.user_id where u.email='${email}' returning id;`,
  );
  const date = freeDate(40);
  const chosen = page.locator('input[name="baseId"]');
  const fill = async () => {
    await page.goto("/cronograma/nueva");
    await page.getByRole("button", { name: new RegExp(baseName) }).click();
    await expect(chosen).toHaveValue(baseId);
    await expect(page.locator('input[name="startLocalTime"]')).toHaveValue(
      "20:30",
    );
    await page.locator('input[name="date"]').fill(date);
    await page.getByRole("button", { name: "Siguiente" }).click();
    await page.locator('input[name="title"]').fill(baseName);
  };
  try {
    await login(page);
    await fill();
    await page.getByRole("button", { name: "Crear borrador" }).click();
    await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}(\?creada=1)?$/);
    // The day is taken now: «Crear borrador igual» replaces «Crear borrador»
    // (plan UI/UX, tanda 2), and the clash of hour is still asked on its own.
    await fill();
    await page.getByRole("button", { name: "Crear borrador igual" }).click();
    await expect(page.getByText("Ya hay una reunión a esa hora")).toBeVisible();
    await expect(chosen).toHaveValue(baseId);
    await page.getByLabel("Crear igual").check();
    await page.getByRole("button", { name: "Crear borrador igual" }).click();
    // The usual meeting already has one that day: that is asked apart, with
    // its own «Crear otra reunión» (tanda 2 of the plan UI/UX).
    await page.getByRole("button", { name: "Crear otra reunión" }).click();
    await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}(\?creada=1)?$/);
  } finally {
    sql(
      `update public.meeting_bases set archived_at=now() where id='${baseId}';`,
    );
  }
});
