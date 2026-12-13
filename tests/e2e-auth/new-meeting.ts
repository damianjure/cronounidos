import type { Page } from "@playwright/test";

// «Nueva reunión» asks one question per screen (tanda 4). Answers the first two
// for a blank meeting and leaves the title and the teams on screen.
export async function startBlankMeeting(page: Page, date: string) {
  await page.getByRole("button", { name: /^En blanco/ }).click();
  await page.locator('input[name="date"]').fill(date);
  await page.getByRole("button", { name: "Siguiente" }).click();
}
