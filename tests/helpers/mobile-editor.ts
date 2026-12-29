import { expect, type Locator, type Page } from "@playwright/test";
export async function focusMove(page: Page, name: string) {
  // «Subir/Bajar» live in the block's move menu: open it first. While the menu
  // is closed its buttons are not in the accessibility tree, so the menu is
  // found by the buttons' aria-label, not by role.
  const menu = page.locator("details.block-move-menu", {
    has: page.locator(`button[aria-label=${JSON.stringify(name)}]`),
  });
  // The open activity detail repeats the same labels in its «Mover» group
  // (#401), so the button is taken from the row's menu only.
  const button = menu.getByRole("button", { name, exact: true });
  await menu.locator("summary").focus();
  await menu.evaluate((el) => el.setAttribute("open", ""));
  await button.click();
}
/**
 * Opens the place where the first activity's fields are edited: the side
 * detail on desktop and the edit sheet on mobile. Tapping the row opens the
 * edit sheet directly (there is no read-only sheet in between).
 */
export async function openFirstActivityEditor(page: Page, mobile: boolean) {
  const select = page.locator(".editor-block .block-select").first();
  if (!mobile) return select.click();
  const save = page.getByRole("button", {
    name: "Guardar actividad",
    exact: true,
  });
  if (await save.isVisible()) return;
  await select.click();
}
/**
 * The note of the activity: «Nota para el equipo», or «Nota para Coordinación»
 * without a team. When it is empty the editor shows «+ Nota para…» instead (plan
 * UI/UX 17/12/2026): tapping it opens the field.
 */
export async function privateNote(scope: Page | Locator) {
  const field = scope.getByLabel(/^Nota para (el equipo|Coordinación)$/);
  const add = scope.getByRole("button", {
    name: /^\+ Nota para (el equipo|Coordinación)$/,
  });
  if (await add.isVisible()) await add.click();
  return field;
}
export async function openMobileEdit(page: Page) {
  const save = page.getByRole("button", {
    name: "Guardar actividad",
    exact: true,
  });
  if (!(await save.isVisible())) {
    await page.locator(".block-select").first().click();
  }
}
export async function finishMobileEdit(page: Page) {
  const editor = page.getByRole("dialog", {
    name: "Editar actividad",
    exact: true,
  });
  const close = page
    .getByRole("dialog")
    .getByRole("button", { name: "Cerrar detalles" });
  if (await editor.isVisible()) {
    await editor
      .getByRole("button", { name: "Guardar actividad", exact: true })
      .click();
    await expect(editor).toHaveCount(0);
  }
  if (await close.isVisible()) {
    await close.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
}
export async function addMember(
  page: Page,
  team: ReturnType<Page["getByRole"]>,
  name: string,
) {
  const multi = team.getByRole("button", {
    name: "Agregar integrantes",
    exact: true,
  });
  await expect(
    multi.or(
      team.locator("summary").filter({ hasText: /^Agregar integrante$/ }),
    ),
  ).toBeVisible();
  if (await multi.isVisible()) {
    await multi.click();
    const dialog = page.getByRole("dialog", { name: /^Sumar a / });
    await dialog.getByRole("checkbox", { name, exact: true }).check();
    await dialog
      .getByRole("button", { name: "Agregar 1 persona", exact: true })
      .click();
  } else {
    await team
      .locator("summary")
      .filter({ hasText: /^Agregar integrante$/ })
      .click();
    await team.locator('select[name="personId"]').selectOption({ label: name });
    await team
      .getByRole("button", { name: "Agregar al equipo", exact: true })
      .click();
  }
}
