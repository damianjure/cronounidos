import { execFileSync } from "node:child_process";
import {
  test,
  expect,
  type Locator,
  type Page,
} from "../helpers/local-browser";

function sql(query: string) {
  const db = process.env.E2E_DB_URL!;
  if (!/^postgresql?:\/\/[^@]+@127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(db))
    throw Error("Solo fixtures locales");
  return execFileSync(
    "psql",
    [db, "-X", "-v", "ON_ERROR_STOP=1", "-Atqc", query],
    { encoding: "utf8" },
  ).trim();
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

/** Opens every fold around the form. */
const unfold = (form: Locator) =>
  form.evaluate((el) => {
    for (
      let up = el.closest("details");
      up;
      up = up.parentElement!.closest("details")
    )
      up.open = true;
  });

const alert = (page: Page, text: string) =>
  page.getByRole("alert").filter({ hasText: text });
const NO_CONNECTION = "No se guardó. Revisá tu conexión";
const SERVER_PROBLEM = "No se guardó por un problema nuestro";

test("lo escrito sigue en su lugar si falla el envío, y se guarda una sola vez", async ({
  page,
  context,
}, info) => {
  const title = `QA Corte ${info.project.name}-${Date.now()}`;
  const stored = () =>
    sql(`select count(*) from public.songs where title='${title}'`);
  await login(page);
  await page.goto("/recursos?tab=canciones");
  const form = page
    .locator("form")
    .filter({ has: page.locator('input[name="artist"]') })
    .filter({ hasText: "Agregar" });
  await unfold(form);
  const box = form.locator('input[name="title"]');
  const artist = form.locator('input[name="artist"]');
  const tag = form.locator('select[name="tag"]');
  const add = form.getByRole("button", { name: "Agregar", exact: true });
  await box.fill(title);
  await artist.fill("Banda ficticia");
  await tag.selectOption("both");
  const kept = async () => {
    await expect(box).toHaveValue(title);
    await expect(artist).toHaveValue("Banda ficticia");
    await expect(tag).toHaveValue("both");
    await expect(page.getByText("No pudimos cargar esta página")).toHaveCount(
      0,
    );
    expect(stored()).toBe("0");
  };

  await context.setOffline(true);
  await add.click();
  await expect(alert(page, NO_CONNECTION)).toBeVisible();
  await kept();
  await context.setOffline(false);

  // The server fails with the connection up.
  await page.route("**/recursos**", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 500, body: "error" })
      : route.fallback(),
  );
  await add.click();
  await expect(alert(page, SERVER_PROBLEM)).toBeVisible();
  await kept();
  await page.unroute("**/recursos**");

  await add.click();
  await expect(page).toHaveURL(/ok=/);
  expect(stored()).toBe("1");
  // Saved: the form is ready for another one.
  await expect(box).toHaveValue("");
});

test("un formulario con estado propio también conserva lo escrito", async ({
  page,
  context,
}, info) => {
  const name = `QA Corte equipo ${info.project.name}-${Date.now()}`;
  const teamId = sql(
    `insert into public.teams(org_id,name) select id,'${name}' from public.organizations where slug='crono-e2e' returning id`,
  );
  const stored = () =>
    sql(
      `select count(*) from public.roles where team_id='${teamId}' and name='Función ficticia'`,
    );
  await login(page);
  await page.goto(`/personas?view=equipos&team=${teamId}`);
  // On a phone the functions are behind their own tab.
  const tab = page.getByRole("tab", { name: "Funciones", exact: true });
  if (await tab.isVisible()) await tab.click();
  const form = page
    .locator("form")
    .filter({ has: page.locator(`input[name="teamId"][value="${teamId}"]`) })
    .filter({ has: page.locator('input[name="kind"][value="roles"]') })
    .last();
  await unfold(form);
  const box = form.locator('input[name="name"]');
  const add = form.locator("button:not([type=button])");
  await box.fill("Función ficticia");
  await context.setOffline(true);
  await add.click();
  await expect(alert(page, NO_CONNECTION)).toBeVisible();
  await expect(box).toHaveValue("Función ficticia");
  expect(stored()).toBe("0");
  await context.setOffline(false);
  await add.click();
  await expect.poll(stored).toBe("1");
});
