import { privateNote } from "../../helpers/mobile-editor";
import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
import AxeBuilder from "@axe-core/playwright";
test("consulta por niveles: equipo, canciones, notas, Atrás y retorno de foco", async ({
  page,
}, info) => {
  await demoGoto(page, "/demo/cronograma");
  await expect(
    page.getByRole("button", { name: /Mover|Arrastrar/ }),
  ).toHaveCount(0);
  const trigger = page.getByRole("button", {
    name: /10:10.*Alabanza y Adoración/,
  });
  await trigger.click();
  const dialog = page
    .getByRole(info.project.name.startsWith("mobile") ? "dialog" : "region")
    .filter({ has: page.getByRole("button", { name: "Cerrar detalles" }) });
  await expect(dialog).toHaveAccessibleName("Alabanza y Adoración");
  await dialog.getByRole("button", { name: /Equipo ficticio/ }).click();
  await expect(dialog).toHaveAccessibleName("Equipo ficticio");
  await expect(dialog).toContainText("Alex Ejemplo");
  await expect(dialog).toContainText("Función de prueba");
  await page.goBack();
  await expect(dialog).toHaveAccessibleName("Alabanza y Adoración");
  await dialog.getByRole("button", { name: "Nota para el equipo" }).click();
  await expect(dialog).toContainText("Indicaciones ficticias de alabanza.");
  await dialog
    .getByRole("button", { name: "Volver al detalle anterior" })
    .click();
  await expect(dialog).toHaveAccessibleName("Alabanza y Adoración");
  await dialog.getByRole("button", { name: "Canción de prueba" }).click();
  await expect(dialog).toContainText("Artista ficticio");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveAccessibleName("Alabanza y Adoración");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath("consulta-detalle.png") });
  await dialog.getByRole("button", { name: "Cerrar detalles" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/\/demo\/cronograma$/);
});
test("opcional vacío no aparece y cerrar un nivel profundo vuelve a la lista", async ({
  page,
}, info) => {
  await demoGoto(page, "/demo/cronograma");
  await page.getByRole("button", { name: /10:00.*Prueba de sonido/ }).click();
  const dialog = page
    .getByRole(info.project.name.startsWith("mobile") ? "dialog" : "region")
    .filter({ has: page.getByRole("button", { name: "Cerrar detalles" }) });
  await expect(dialog.getByRole("heading", { name: "Canciones" })).toHaveCount(
    0,
  );
  await dialog.getByRole("button", { name: "Cerrar detalles" }).click();
  await demoGoto(page, "/demo/cronograma");
  await page
    .getByRole("button", { name: /10:10.*Alabanza y Adoración/ })
    .click();
  await dialog.getByRole("button", { name: /Enlace de ejemplo/ }).click();
  await expect(
    dialog.getByRole("link", { name: /Abrir recurso original/ }),
  ).toHaveAttribute("rel", "noopener noreferrer");
  await dialog.getByRole("button", { name: "Cerrar detalles" }).click();
  await expect(dialog).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("mobile: consultar bloque, editar separado y confirmar descarte al volver", async ({
  page,
}, info) => {
  test.skip(
    !info.project.name.startsWith("mobile"),
    "Recorrido específico mobile; desktop mantiene panel lateral.",
  );
  await demoGoto(page, "/demo/editor");
  const trigger = page.locator(".block-select").first();
  await trigger.click();
  const edit = page.getByRole("dialog", {
    name: "Editar actividad",
    exact: true,
  });
  await (await privateNote(edit)).fill("Cambios sin guardar");
  const question = page.getByRole("alertdialog", {
    name: "¿Cerrar sin guardar?",
  });
  await page.goBack();
  await question.getByRole("button", { name: "Seguir editando" }).click();
  await expect(question).toHaveCount(0);
  await expect(edit).toBeVisible();
  await expect(
    edit.getByLabel("Nota para Coordinación", { exact: true }),
  ).toHaveValue("Cambios sin guardar");
  await edit.getByRole("button", { name: "Cancelar", exact: true }).click();
  await question.getByRole("button", { name: "Cerrar sin guardar" }).click();
  await expect(edit).toHaveCount(0);
  await trigger.click();
  await expect(
    edit.getByRole("button", { name: "+ Nota para Coordinación", exact: true }),
  ).toBeVisible();
  await (await privateNote(edit)).fill("Nota guardada");
  await edit
    .getByRole("button", { name: "Guardar actividad", exact: true })
    .click();
  await expect(edit).toHaveCount(0);
  // Saving returns to the list: reopening shows what was saved.
  await trigger.click();
  await expect(
    edit.getByLabel("Nota para Coordinación", { exact: true }),
  ).toHaveValue("Nota guardada");
});

test("consulta móvil oscura y preview Mobile conservan panel, foco y contraste", async ({
  page,
}, info) => {
  // Theme and view live in the sheet «Este dispositivo» of «Mi cuenta», which
  // needs a session.
  await demoGoto(page, "/cuenta");
  await page.getByRole("button", { name: /Este dispositivo/ }).click();
  const device = page.getByRole("dialog");
  await device.getByLabel("Tema", { exact: true }).selectOption("dark");
  if (info.project.name.startsWith("desktop")) {
    await device.getByRole("button", { name: "Vista computadora" }).click();
    await expect(page.locator(".shell")).toHaveAttribute(
      "data-preview",
      "mobile",
    );
  }
  await demoGoto(page, "/demo/cronograma");
  await page
    .getByRole("button", { name: /10:10.*Alabanza y Adoración/ })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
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
  await page.screenshot({ path: info.outputPath("consulta-oscura.png") });
});
