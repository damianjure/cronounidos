import { test, expect, type Page } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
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
test("calendario: leyenda visible y crear solo en el día con intención", async ({
  page,
}) => {
  await login(page);
  // A month far from fixtures: every day is empty.
  await page.goto("/calendario?month=2031-03");
  const legend = page.getByRole("list", { name: "Cómo leer los indicadores" });
  await expect(legend.getByRole("listitem")).toHaveCount(4);
  await expect(legend).toContainText("Menos de 60%");
  await page.mouse.move(0, 0);
  const opacity = (day: string) =>
    page
      .getByRole("link", { name: `Crear reunión el ${day}` })
      .evaluate((link) => getComputedStyle(link).opacity);
  await page
    .getByRole("button", { name: "Ver reuniones del 10 de marzo" })
    .click();
  await page.mouse.move(0, 0);
  await expect.poll(() => opacity("2031-03-12")).toBe("0");
  await expect.poll(() => opacity("2031-03-10")).toBe("1");
  await page.getByRole("link", { name: "Crear reunión el 2031-03-12" }).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect.poll(() => opacity("2031-03-12")).toBe("1");
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
});
