import { expect, type Page, type TestInfo } from "@playwright/test";

/** Checks one step of a guided tour: its words, its place, and a capture. */
export function tourCard(page: Page, info: TestInfo) {
  const card = page.locator(".tour-card");
  let shot = 0;
  const place = () =>
    page.evaluate(() => {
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
  const at = async (progress: string, title: string) => {
    await expect(card).toContainText(progress);
    await expect(card).toContainText(title);
    // The whole card is on screen and does not cover what it points at.
    await expect
      .poll(place, { message: title })
      .toEqual({ inside: true, covers: false });
    await page.screenshot({ path: info.outputPath(`paso-${++shot}.png`) });
  };
  return {
    card,
    at,
    next: card.getByRole("button", { name: "Siguiente" }),
  };
}
