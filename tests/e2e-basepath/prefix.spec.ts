import { test, expect, type Page } from "../helpers/local-browser";
import { finishMobileEdit, openMobileEdit } from "../helpers/mobile-editor";
import path from "node:path";

const prefix = "/crono";
async function login(page: Page) {
  await page.goto(`${prefix}/ingresar`);
  await page
    .getByLabel("Correo electrónico")
    .fill("e2e-admin@cronounidos.invalid");
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/crono\/inicio$/);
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
  await expect(page).toHaveURL(/\/crono\/$/);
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
    start_url: "/crono/",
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
    "/crono/offline.html",
  ]);
  await context.setOffline(true);
  await page.goto(`${prefix}/cronograma/ejemplo`);
  await expect(
    page.getByRole("heading", { name: "Estás sin conexión" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Volver a intentar" }),
  ).toHaveAttribute("href", "");
  await context.setOffline(false);
  expect(errors).toEqual([]);
});

test("prefijo: denegaciones y callbacks nunca redirigen fuera de /crono", async ({
  request,
  page,
}) => {
  for (const route of [
    "/inicio",
    "/recursos/00000000-0000-4000-8000-000000000001",
    "/auth/callback?error=access_denied",
    "/auth/confirm?token_hash=invalid&type=invalid",
  ]) {
    const response = await request.get(`${prefix}${route}`, {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    const location = response.headers().location;
    expect(new URL(location, "http://127.0.0.1:3102").pathname).toBe(
      "/crono/ingresar",
    );
  }
  await page.goto(`${prefix}/ingresar`);
  await page.getByRole("link", { name: "Crear cuenta", exact: true }).click();
  await expect(page).toHaveURL(/\/crono\/registro$/);
  await page
    .getByRole("link", { name: "Ya tengo cuenta", exact: true })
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
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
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
  await page
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cerrar sesión" })
    .click();
  await expect(page).toHaveURL(/\/crono\/salida$/);
  await expect(
    page.getByText("Ya podés volver a la agenda pública."),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => caches.keys()))
    .toEqual(["otra-app-prueba"]);
  const denied = await context.request.get(`${prefix}/inicio`, {
    maxRedirects: 0,
  });
  expect(denied.status()).toBe(307);
  expect(denied.headers().location).toContain("/crono/ingresar");
});

test("prefijo: Storage privado y alta/edición/publicación real en Supabase local", async ({
  page,
  context,
}, info) => {
  await login(page);
  const suffix = `${info.project.name}-${Date.now()}`;
  const title = `Archivo prefijo ${suffix}`;
  await page.goto(`${prefix}/recursos?tab=contenidos`);
  const upload = page.locator("details").filter({
    has: page.locator("summary", { hasText: "Subir archivo privado" }),
  });
  await upload.locator("summary").click();
  await upload.locator('input[name="title"]').fill(title);
  await upload
    .locator('input[type="file"]')
    .setInputFiles(path.resolve("public/icons/icon-192.png"));
  await upload.getByRole("button", { name: "Subir recurso" }).click();
  const row = page
    .locator("li")
    .filter({ has: page.getByRole("heading", { name: title }) });
  const href = await row
    .getByRole("link", { name: "Abrir archivo privado" })
    .getAttribute("href");
  expect(href).toMatch(/^\/crono\/recursos\/[0-9a-f-]+$/);
  const signed = await context.request.get(href!, { maxRedirects: 0 });
  expect(signed.status()).toBe(307);
  expect(signed.headers().location).toContain("/storage/v1/object/sign/");
  await page.goto(`${prefix}/cronograma/nueva`);
  const meeting = `Reunión prefijo ${suffix}`;
  await page.locator('input[name="title"]').fill(meeting);
  await page.locator('input[name="date"]').fill("2026-11-22");
  await page.getByRole("button", { name: "Crear borrador" }).click();
  await expect(page).toHaveURL(/\/crono\/cronograma\/[0-9a-f-]{36}$/);
  const meetingId = page.url().split("/").at(-1)!;
  await page.goto(`${prefix}/cronograma`);
  await page.getByRole("textbox", { name: "Buscar reunión" }).fill(meeting);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page).toHaveURL(/\/crono\/cronograma\?/);
  expect(new URL(page.url()).searchParams.get("q")).toBe(meeting);
  await expect(
    page.getByRole("heading", { name: meeting, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Historial", exact: true }),
  ).toHaveAttribute("href", new RegExp("^/crono/cronograma\\?"));
  await page.goto(`${prefix}/cronograma/${meetingId}`);
  const addBlock = page
    .getByRole("button", { name: "Agregar actividad", exact: true })
    .first();
  if (await addBlock.isVisible()) await addBlock.click();
  else
    await page
      .getByRole("button", { name: "Agregar actividad", exact: true })
      .click();
  const picker = page.getByRole("dialog", { name: "Agregar actividad" });
  const activity = `Actividad prefijo ${suffix}`;
  const privateNote = `Nota privada ${suffix}`;
  await picker.getByRole("button", { name: /Actividad personalizada/ }).click();
  await picker.getByLabel("Nombre del bloque").fill(activity);
  await picker
    .getByRole("button", { name: "Crear actividad", exact: true })
    .click();
  await openMobileEdit(page);
  await page.getByLabel("Notas privadas", { exact: true }).fill(privateNote);
  await finishMobileEdit(page);
  await page
    .getByRole("button", { name: "Guardar ahora", exact: true })
    .click();
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await page
    .getByRole("alertdialog", { name: "¿Publicar los cambios?" })
    .getByRole("button", { name: "Publicar cambios", exact: true })
    .click();
  await expect(
    page
      .locator("[data-sonner-toast]")
      .filter({ hasText: "Cambios publicados." }),
  ).toBeVisible();
  const publicResponse = await context.request.get(
    `${prefix}/reuniones/${meetingId}`,
  );
  expect(publicResponse.status()).toBe(200);
  const publicHtml = await publicResponse.text();
  expect(publicHtml).toContain("Agenda de la reunión");
  expect(publicHtml).toContain(activity);
  expect(publicHtml).not.toContain(privateNote);
  await page.goto(`${prefix}/cronograma/${meetingId}/ver`);
  await expect(
    page.getByRole("heading", { name: meeting, exact: true }),
  ).toBeVisible();
});
