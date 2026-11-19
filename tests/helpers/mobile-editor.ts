import { expect, type Page } from "@playwright/test";
export async function focusMove(page: Page, name: string) {
  const button = page.getByRole("button", { name, exact: true });
  // «Subir/Bajar» live in the block's move menu: open it first.
  const menu = page.locator("details.block-move-menu", { has: button });
  await menu.locator("summary").focus();
  await menu.evaluate((el) => el.setAttribute("open", ""));
  await button.click();
}
export async function openMobileEdit(page: Page) {
  if (!(await page.getByLabel("Notas privadas", { exact: true }).isVisible())) {
    await page.locator(".block-select").first().click();
    await page
      .getByRole("button", { name: "Editar actividad", exact: true })
      .click();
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
    // Saving reopens the activity's consultation sheet asynchronously.
    await close.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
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
    const dialog = page.getByRole("dialog", {
      name: "Agregar integrantes",
      exact: true,
    });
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
