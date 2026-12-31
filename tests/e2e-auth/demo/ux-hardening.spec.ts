import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
import { designTokens } from "../../../src/lib/design-tokens";
import { openActivityPicker } from "../../helpers/editor-add";
test("selector de bloques no abre teclado móvil y conserva búsqueda desktop", async ({
  page,
}, info) => {
  await demoGoto(page, "/demo/editor");
  const picker = await openActivityPicker(page);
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
      : picker.getByRole("textbox", {
          name: "Nombre de la actividad",
          exact: true,
        }),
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
    ["dark", designTokens.background.dark],
    ["light", designTokens.background.light],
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
    page.getByText("Borramos la copia guardada en este dispositivo."),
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
