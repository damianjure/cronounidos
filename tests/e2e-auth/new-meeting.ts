import type { Page } from "@playwright/test";

// «Nueva reunión» asks one question per screen (tanda 4). Answers the first two
// for a blank meeting and leaves the title and the teams on screen. What comes
// proposed from the last meeting is cleared, so each test starts the same.
export async function startBlankMeeting(page: Page, date: string) {
  await page.getByRole("button", { name: /^En blanco/ }).click();
  await page.locator('input[name="date"]').fill(date);
  await page.locator('input[name="startLocalTime"]').fill("10:00");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page
    .getByRole("heading", { name: "¿Qué equipos participan?" })
    .waitFor();
  const clear = page.getByRole("button", { name: "Desmarcar todos" });
  if (await clear.isVisible()) await clear.click();
}
