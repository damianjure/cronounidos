import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
test("selector de bloques no abre teclado móvil y conserva búsqueda desktop", async ({
  page,
}, info) => {
  await demoGoto(page, "/demo/editor");
  const add = page
    .getByRole("button", { name: "Agregar actividad", exact: true })
    .first();
  if (await add.isVisible()) await add.click();
  else
    await page
      .getByRole("button", { name: "Agregar actividad", exact: true })
      .click();
  const picker = page.getByRole("dialog", { name: "Agregar actividad" });
  await expect(picker).toBeVisible();
  await expect(
    picker.getByRole(
      info.project.name.startsWith("mobile") ? "button" : "searchbox",
      {
        name: info.project.name.startsWith("mobile")
          ? "Cerrar"
          : "Buscar tipo de actividad",
        exact: true,
      },
    ),
  ).toBeFocused();
  await picker
    .getByRole("button", { name: /Actividad personalizada Actividad/ })
    .click();
  await expect(
    info.project.name.startsWith("mobile")
      ? picker.getByRole("button", { name: "Cerrar", exact: true })
      : picker.getByRole("textbox", { name: "Nombre del bloque", exact: true }),
  ).toBeFocused();
  await picker
    .getByRole("button", { name: "Cambiar tipo", exact: true })
    .click();
  await expect(
    info.project.name.startsWith("mobile")
      ? picker.getByRole("button", { name: "Cerrar", exact: true })
      : picker.getByRole("searchbox", {
          name: "Buscar tipo de actividad",
          exact: true,
        }),
  ).toBeFocused();
});
test("color del navegador sigue tema manual y no el sistema", async ({
  page,
}) => {
  // The theme selector lives in the sheet «Este dispositivo» of «Mi cuenta»,
  // which needs a session.
  await demoGoto(page, "/cuenta");
  await page.getByRole("button", { name: /Este dispositivo/ }).click();
  const device = page.getByRole("dialog");
  for (const [theme, color] of [
    ["dark", "#272b30"],
    ["light", "#f2eee0"],
  ]) {
    await device.getByLabel("Tema", { exact: true }).selectOption(theme);
    await expect
      .poll(() =>
        page
          .locator('meta[name="theme-color"]')
          .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("content"))),
      )
      .toEqual([color, color]);
  }
});
test("logout borra búsqueda privada del directorio sin tocar otra app", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    sessionStorage.setItem("crono:directory:qa:personas", "Nombre ficticio");
    sessionStorage.setItem("otra-app", "conservar");
  });
  await page.goto("/salida");
  await expect(
    page.getByText("Podés volver a ingresar o consultar la agenda pública."),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("crono:directory:qa:personas"),
    ),
  ).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("otra-app"))).toBe(
    "conservar",
  );
});
