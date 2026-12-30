import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "../helpers/local-browser";

async function login(page: Page) {
  await page.goto("/ingresar");
  await page
    .getByRole("textbox", { name: "Correo electrónico" })
    .fill("e2e-admin@cronounidos.invalid");
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

function sql(query: string) {
  const db = process.env.E2E_DB_URL!;
  if (!/^postgresql?:\/\/[^@]+@127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(db))
    throw Error("Solo fixtures locales");
  return execFileSync(
    "psql",
    [db, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-Atc", query],
    { encoding: "utf8" },
  ).trim();
}

// The steps count the teams only when there are some to pick.
let team = "";
test.beforeAll(() => {
  team = sql(
    `insert into public.teams(org_id,name) select id,'Recorrido ${Date.now()}' from public.organizations where slug='crono-e2e' returning id;`,
  );
});
test.afterAll(() => {
  sql(`update public.teams set active=false where id='${team}';`);
});

// The copy needs the meeting that the first test creates.
test.describe.configure({ mode: "serial" });

test("el recorrido acompaña a crear una reunión y sigue en el editor", async ({
  page,
}, info) => {
  await login(page);
  await page.goto("/cronograma/nueva");
  await page.getByRole("button", { name: "Mostrame", exact: true }).click();
  const card = page.locator(".tour-card");
  const next = card.getByRole("button", { name: "Siguiente" });
  let shot = 0;
  const at = async (progress: string, title: string) => {
    await expect(card).toContainText(progress);
    await expect(card).toContainText(title);
    // The whole card is on screen and does not cover what it points at.
    const place = await page.evaluate(() => {
      const box = document.querySelector(".tour-card")!.getBoundingClientRect();
      const lit = document
        .querySelector(".driver-active-element")!
        .getBoundingClientRect();
      return {
        inside:
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= innerWidth &&
          box.bottom <= innerHeight,
        covers:
          box.top < lit.bottom - 1 &&
          box.bottom > lit.top + 1 &&
          box.left < lit.right - 1 &&
          box.right > lit.left + 1,
      };
    });
    await page.screenshot({ path: info.outputPath(`paso-${++shot}.png`) });
    expect(place, title).toEqual({ inside: true, covers: false });
  };

  await at("Recorrido: 1 de 8", "Elegí desde dónde arrancar");
  await expect(next).toHaveCount(0);
  await page.getByRole("button", { name: /^En blanco/ }).click();

  await at("Recorrido: 2 de 8", "Poné la fecha y la hora");
  // Without a date it does not move on.
  await page.locator('input[name="date"]').fill("");
  await next.click();
  await expect(card).toContainText("Recorrido: 2 de 8");
  const date =
    info.project.name === "mobile-auth" ? "2032-02-11" : "2032-02-04";
  await page.locator('input[name="date"]').fill(date);
  await next.click();

  await at("Recorrido: 3 de 8", "Marcá los equipos");
  await next.click();
  await at("Recorrido: 4 de 8", "Ponele un título");
  await page.getByRole("textbox", { name: "Título" }).fill("");
  await next.click();
  await expect(card).toContainText("Recorrido: 4 de 8");
  await page
    .getByRole("textbox", { name: "Título" })
    .fill(`Recorrido ${info.project.name}`);
  await next.click();

  await at("Recorrido: 5 de 8", "Creala cuando esté");
  await expect(next).toHaveCount(0);
  // Without a connection it steps aside for the notice; trying again goes on.
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Crear borrador" }).click();
  await expect(
    page.getByText("No pudimos confirmar la reunión").first(),
  ).toBeVisible();
  await expect(card).toHaveCount(0);
  await page.context().setOffline(false);
  await page.locator(".create-bar button").last().click();
  await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}/);

  await at("Recorrido: 6 de 8", "Armá el programa");
  await next.click();
  await at("Recorrido: 7 de 8", "Mirá quién falta");
  // The notice of the new draft goes away before anybody gets here.
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
  await next.click();
  await at("Recorrido: 8 de 8", "Publicá cuando esté");
  await card.getByRole("button", { name: "Terminar" }).click();
  await expect(card).toHaveCount(0);

  // Finished: neither the editor nor «Nueva reunión» brings it back alone.
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Actividades", exact: true }),
  ).toBeVisible();
  await expect(card).toHaveCount(0);

  // A mark left by a tour that did not end here (a series) starts nothing.
  await page.evaluate(() => sessionStorage.setItem("crono:meeting-tour", "5"));
  await page.goto(new URL(page.url()).pathname);
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem("crono:meeting-tour")),
    )
    .toBeNull();
  await expect(card).toHaveCount(0);

  await page.goto("/cronograma/nueva");
  await expect(page.getByRole("button", { name: /^En blanco/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mostrame" })).toHaveCount(0);

  // «Cómo funciona» opens it again, and leaving gives the screen back.
  await page.getByText("Cómo funciona", { exact: true }).click();
  await page.getByRole("button", { name: "Mostrarme paso a paso" }).click();
  await expect(card).toContainText("Recorrido: 1 de 8");
  await card.getByRole("button", { name: "Salir del recorrido" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: /^En blanco/ }).click();
  await expect(page.getByRole("heading", { name: "¿Cuándo?" })).toBeVisible();
});

test("el enlace de Ayuda abre el recorrido ya empezado", async ({ page }) => {
  await login(page);
  await page.goto("/cronograma/nueva?recorrido=1");
  const card = page.locator(".tour-card");
  await expect(card).toContainText("Recorrido: 1 de 8");

  // Escape closes the sheet first, and the tour only when nothing is over it.
  await page.getByRole("button", { name: /^Copiar una reunión/ }).click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mostrame" })).toHaveCount(0);
});

test("copiar son seis pasos, abre su ventana, y se puede salir a la mitad", async ({
  page,
}, info) => {
  await login(page);
  const card = page.locator(".tour-card");
  const date =
    info.project.name === "mobile-auth" ? "2032-03-10" : "2032-03-03";
  await page.goto("/cronograma/nueva?recorrido=1");
  await expect(card).toContainText("Recorrido: 1 de 8");
  // The test before this one left a meeting to copy.
  await page.getByRole("button", { name: /^Copiar una reunión/ }).click();
  await page.locator("dialog[open] .copy-sources li button").first().click();
  await expect(card).toContainText("Recorrido: 2 de 6");
  await page.locator('input[name="date"]').fill(date);
  await card.getByRole("button", { name: "Siguiente" }).click();
  await expect(card).toContainText("Recorrido: 3 de 6");
  await page.screenshot({ path: info.outputPath("copiar-crear.png") });

  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ path: info.outputPath("copiar-oscuro.png") });
  await page.emulateMedia({ colorScheme: "light" });

  // What no step points at still works while the tour is on.
  const title = page.getByRole("textbox", { name: "Título" });
  await title.fill(`Copia ${info.project.name}`);
  await title.press("ArrowLeft");
  await expect(card).toContainText("Recorrido: 3 de 6");

  // Left halfway, what was typed stays and the editor opens without the tour.
  await card.getByRole("button", { name: "Salir del recorrido" }).click();
  await expect(page.locator('input[name="date"]')).toHaveValue(date);
  await page.getByRole("button", { name: "Crear copia" }).click();
  await expect(page).toHaveURL(/\/cronograma\/[0-9a-f-]{36}/);
  await expect(
    page.getByRole("heading", { name: "Actividades", exact: true }),
  ).toBeVisible();
  await expect(card).toHaveCount(0);
});
