import { test, expect, type Page } from "../helpers/local-browser";
import {
  finishMobileEdit,
  openMobileEdit,
  privateNote,
} from "../helpers/mobile-editor";
import path from "node:path";
import { startBlankMeeting } from "../e2e-auth/new-meeting";
import { openActivityPicker } from "../helpers/editor-add";

const prefix = "/crono";
async function login(page: Page) {
  await page.goto(`${prefix}/ingresar`);
  await page
    .getByLabel("Correo electrónico")
    .fill("e2e-admin@cronounidos.invalid");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/crono\/inicio$/);
}

// Without a session a page answers 307, or 200 with the redirect inside when
// its shell was already on the way. Both must end in this app's own sign-in.
async function expectSignIn(page: Page, route: string) {
  const response = await page.request.get(`${prefix}${route}`, {
    maxRedirects: 0,
  });
  if (response.status() === 307)
    expect(
      new URL(response.headers().location, "http://127.0.0.1:3102").pathname,
    ).toBe("/crono/ingresar");
  else expect(response.status()).toBe(200);
  await page.goto(`${prefix}${route}`);
  await expect(page).toHaveURL(/\/crono\/ingresar(\?|$)/);
}

test("prefijo: navegación, assets, manifest, worker y offline aislados", async ({
  page,
  context,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const root = await request.get("/", { maxRedirects: 0 });
  expect(root.status()).toBe(307);
  expect(root.headers().location).toBe("http://127.0.0.1:3102/crono/");
  await page.goto(prefix);
  // Without a session the front door is the sign-in.
  await expect(page).toHaveURL(/\/crono\/ingresar$/);
  await expect(page).toHaveTitle(/Crono US/);
  const links = await page
    .locator('a[href^="/"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")));
  expect(links.length).toBeGreaterThan(0);
  expect(links.every((href) => href?.startsWith(`${prefix}/`))).toBe(true);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    `${prefix}/manifest.webmanifest`,
  );
  const manifest = await (
    await request.get(`${prefix}/manifest.webmanifest`)
  ).json();
  expect(manifest).toMatchObject({
    id: "/crono/",
    // The installed app opens on Inicio; `id` keeps the identity.
    start_url: "/crono/?ir=inicio",
    scope: "/crono/",
  });
  for (const icon of manifest.icons) {
    expect(icon.src).toMatch(/^\/crono\/icons\//);
    expect((await request.get(icon.src)).ok()).toBe(true);
  }
  const sw = await request.get(`${prefix}/sw.js`);
  expect(sw.headers()["service-worker-allowed"]).toBe("/crono/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.controller?.scriptURL),
    )
    .toContain("/crono/sw.js");
  const scope = await page.evaluate(
    async () => (await navigator.serviceWorker.ready).scope,
  );
  expect(new URL(scope).pathname).toBe("/crono/");
  const cacheKeys = await page.evaluate(async () => {
    const keys = await caches.keys();
    return (
      await Promise.all(
        keys.map(async (k) =>
          (await (await caches.open(k)).keys()).map(
            (r) => new URL(r.url).pathname,
          ),
        ),
      )
    ).flat();
  });
  expect(cacheKeys.sort()).toEqual([
    "/crono/icons/icon-192.png",
    "/crono/icons/icon-512.png",
    "/crono/offline-reader.js",
    "/crono/offline.css",
    "/crono/offline.html",
  ]);
  await context.setOffline(true);
  await page.goto(`${prefix}/cronograma/ejemplo`);
  await expect(
    page.getByRole("heading", { name: "Estás sin conexión" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Reintentar" })).toHaveAttribute(
    "href",
    "",
  );
  await context.setOffline(false);
  expect(errors).toEqual([]);
});

test("prefijo: denegaciones y callbacks nunca redirigen fuera de /crono", async ({
  page,
}) => {
  for (const route of [
    "/inicio",
    "/recursos/00000000-0000-4000-8000-000000000001",
    "/auth/callback?error=access_denied",
    "/auth/confirm?token_hash=invalid&type=invalid",
  ]) {
    await expectSignIn(page, route);
  }
  await page.goto(`${prefix}/ingresar`);
  await page.getByRole("link", { name: "Crear cuenta", exact: true }).click();
  await expect(page).toHaveURL(/\/crono\/registro$/);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Ingresar", exact: true })
    .click();
  await expect(page).toHaveURL(/\/crono\/ingresar$/);
});

test("prefijo: login, cookies acotadas, búsqueda GET nativa y logout sin borrar otra app", async ({
  page,
  context,
}) => {
  await login(page);
  const sessionCookies = (await context.cookies()).filter((c) =>
    c.name.startsWith("sb-"),
  );
  expect(sessionCookies.length).toBeGreaterThan(0);
  expect(sessionCookies.every((c) => c.path === "/crono")).toBe(true);
  await page.goto(`${prefix}/recursos?tab=canciones`);
  await page
    .getByLabel("Buscar por título o artista")
    .fill("Sin coincidencia de prueba");
  await page.getByLabel("Buscar por título o artista").press("Enter");
  await expect(page).toHaveURL(/[?&]q=Sin/);
  expect(new URL(page.url()).pathname).toBe("/crono/recursos");
  expect(new URL(page.url()).searchParams.get("q")).toBe(
    "Sin coincidencia de prueba",
  );
  await page.evaluate(async () => {
    // Finish the initial public-shell install before testing logout cleanup.
    await navigator.serviceWorker.ready;
    await (
      await caches.open("otra-app-prueba")
    ).put("/otra-app", new Response("ajeno"));
    await (
      await caches.open("chrono-public-shell:crono:obsolete")
    ).put("/crono/old", new Response("propio"));
  });
  await page.goto(`${prefix}/inicio`);
  await page.getByLabel("Menú de cuenta").click();
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cerrar sesión" })
    .click();
  await expect(page).toHaveURL(/\/crono\/salida$/);
  await expect(
    page.getByText("Borramos la copia guardada en este dispositivo."),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => caches.keys()))
    .toEqual(["otra-app-prueba"]);
  await expectSignIn(page, "/inicio");
});

test("prefijo: Storage privado y alta/edición/publicación real en Supabase local", async ({
  page,
  context,
}, info) => {
  await login(page);
  const suffix = `${info.project.name}-${Date.now()}`;
  const title = `Archivo prefijo ${suffix}`;
  await page.goto(
    `${prefix}/recursos?tab=contenidos&vista=catalogo&tipo=resources`,
  );
  const mobile = info.project.name.startsWith("mobile");
  if (!mobile) await page.getByRole("button", { name: "+ Recurso" }).click();
  const upload = page.locator("details").filter({
    has: page.locator("summary", { hasText: "Subir archivo privado" }),
  });
  await upload.locator("summary").click();
  await upload.locator('input[name="title"]').fill(title);
  await upload
    .locator('input[type="file"]')
    .setInputFiles(path.resolve("public/icons/icon-192.png"));
  await upload.getByRole("button", { name: "Subir recurso" }).click();
  let file = page
    .locator("details.fold-row")
    .filter({ has: page.locator("summary", { hasText: title }) })
    .getByRole("link", { name: "Abrir archivo privado" });
  if (mobile) await page.getByText(title, { exact: true }).click();
  else {
    await page.getByRole("button", { name: title }).click();
    file = page
      .locator(".library-item:not([hidden])")
      .getByRole("link", { name: "Abrir", exact: true });
  }
  const href = await file.getAttribute("href");
  expect(href).toMatch(/^\/crono\/recursos\/[0-9a-f-]+$/);
  const signed = await context.request.get(href!, { maxRedirects: 0 });
  expect(signed.status()).toBe(307);
  expect(signed.headers().location).toContain("/storage/v1/object/sign/");
  await page.goto(`${prefix}/cronograma/nueva`);
  const meeting = `Reunión prefijo ${suffix}`;
  // Its own day on every run: two meetings cannot start at the same time.
  const day = Math.floor(Date.now() / 1000) % 9000;
  await startBlankMeeting(
    page,
    new Date(Date.UTC(2070, 0, 1) + day * 86_400_000)
      .toISOString()
      .slice(0, 10),
  );
  await page.locator('input[name="title"]').fill(meeting);
  await page.getByRole("button", { name: "Crear borrador" }).click();
  await expect(page).toHaveURL(
    /\/crono\/cronograma\/[0-9a-f-]{36}(\?creada=1)?$/,
  );
  const meetingId = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.goto(`${prefix}/cronograma`);
  await page.getByRole("button", { name: "Buscar reunión" }).click();
  const search = page.getByRole("textbox", { name: "Buscar reunión" });
  await search.fill(meeting);
  await search.press("Enter");
  await expect(page).toHaveURL(/\/crono\/cronograma\?/);
  expect(new URL(page.url()).searchParams.get("q")).toBe(meeting);
  await expect(
    page.getByRole("heading", { name: meeting, exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: "Historial", exact: true }),
  ).toHaveAttribute("href", new RegExp("^/crono/cronograma\\?"));
  await page.goto(`${prefix}/cronograma/${meetingId}`);
  const picker = await openActivityPicker(page);
  const activity = `Actividad prefijo ${suffix}`;
  const noteText = `Nota privada ${suffix}`;
  await picker.getByRole("button", { name: /Actividad personalizada/ }).click();
  await picker.getByLabel("Nombre de la actividad").fill(activity);
  await picker
    .getByRole("button", { name: "Crear actividad", exact: true })
    .click();
  await openMobileEdit(page);
  await (await privateNote(page)).fill(noteText);
  await finishMobileEdit(page);
  await expect(page.locator(".editor-save-status")).toHaveText("Guardado", {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await page
    .getByRole("alertdialog", { name: /¿Publicar (la reunión|los cambios)\?/ })
    .getByRole("button", { name: /^Publicar( igual)?$/ })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Cambios publicados." }),
  ).toBeVisible();
  const publicResponse = await context.request.get(
    `${prefix}/reuniones/${meetingId}`,
  );
  expect(publicResponse.status()).toBe(200);
  const publicHtml = await publicResponse.text();
  expect(publicHtml).toContain("El programa");
  expect(publicHtml).toContain(activity);
  expect(publicHtml).not.toContain(noteText);
  await page.goto(`${prefix}/cronograma/${meetingId}/ver`);
  await expect(
    page.getByRole("heading", { name: meeting, exact: true }),
  ).toBeVisible();
});
