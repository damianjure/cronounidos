import type { Page } from "@playwright/test";

// 12/12/2026: the editor has one «Agregar» sheet (desktop header button, or the
// «Más» chip of the quick field on narrow screens) instead of three big buttons.
const SHEET = /^Agregar( después de .*)?$/;

/** Opens the «Agregar» sheet from whichever control is visible. */
export async function openAddSheet(page: Page) {
  const header = page.locator(".editor-add-actions button").first();
  if (await header.isVisible()) await header.click();
  else await page.locator(".quick-chip-more").click();
  return page.getByRole("dialog", { name: SHEET });
}

/** Opens the full activity-type picker («Tipo de actividad…» in the sheet). */
export async function openActivityPicker(page: Page) {
  const sheet = await openAddSheet(page);
  await sheet.getByRole("button", { name: /Tipo de actividad/ }).click();
  return page.getByRole("dialog", { name: "Agregar actividad" });
}

/** Adds free time through the sheet. */
export async function addFreeTime(page: Page) {
  const sheet = await openAddSheet(page);
  await sheet.getByRole("button", { name: /Tiempo libre/ }).click();
}
