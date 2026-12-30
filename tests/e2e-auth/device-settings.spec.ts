import { test, expect } from "../helpers/local-browser";
import { demoGoto } from "../helpers/demo-login";

// «Tema», «Vista computadora/celular» and «Instalar app» live in the sheet «Este
// dispositivo» of «Mi cuenta», which only exists for an approved member.
async function openDevice(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: /Este dispositivo/ }).click();
  return page.getByRole("dialog");
}

test("tema persiste y tiene las tres opciones", async ({ page }) => {
  await demoGoto(page, "/cuenta");
  let device = await openDevice(page);
  const select = device.getByLabel("Tema", { exact: true });
  await select.selectOption("dark");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  device = await openDevice(page);
  await expect(device.getByLabel("Tema", { exact: true })).toHaveValue("dark");
  await device.getByLabel("Tema", { exact: true }).selectOption("light");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await device.getByLabel("Tema", { exact: true }).selectOption("system");
  await expect(device.getByLabel("Tema", { exact: true })).toHaveValue(
    "system",
  );
});

test("vista Mobile de previsualización solo desktop", async ({
  page,
  isMobile,
}) => {
  await demoGoto(page, "/");
  await expect(
    page.getByRole("banner").getByRole("button", { name: /Vista/ }),
  ).toHaveCount(0);
  await page.goto("/cuenta");
  const device = await openDevice(page);
  const switcher = device.getByRole("button", { name: "Vista computadora" });
  if (isMobile) {
    await expect(switcher).toHaveCount(0);
    return;
  }
  await switcher.click();
  await expect(page.locator(".shell")).toHaveAttribute(
    "data-preview",
    "mobile",
  );
  // A member gets the bottom navigation in the mobile preview (a guest has none).
  await expect(
    page.getByRole("navigation", { name: "Navegación móvil" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator(".shell")).toHaveAttribute(
    "data-preview",
    "mobile",
  );
  await (
    await openDevice(page)
  )
    .getByRole("button", { name: "Vista celular" })
    .click();
  await expect(page.locator(".shell")).toHaveAttribute(
    "data-preview",
    "desktop",
  );
  await expect(
    page.getByRole("navigation", { name: "Navegación principal" }),
  ).toBeVisible();
});

test("tablet táctil no ofrece selector desktop", async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const media = original(query);
      if (query.includes("hover:hover") || query.includes("pointer:fine"))
        return {
          ...media,
          matches: false,
          addEventListener: () => {},
          removeEventListener: () => {},
        };
      return media;
    };
  });
  await page.setViewportSize({ width: 1024, height: 768 });
  await demoGoto(page, "/cuenta");
  await openDevice(page);
  await expect(page.getByRole("button", { name: /Vista/ })).toHaveCount(0);
});
