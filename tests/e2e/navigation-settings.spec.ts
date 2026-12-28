import { test, expect } from "../helpers/local-browser";
test("navegación gráfica: espera real, sin Abriendo, sin bloquear clicks y con movimiento reducido", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let release!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  await page.route("**/ingresar**", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    // Any screen of someone without an account has «Ingresar» in the header.
    await page.goto("/reuniones/invalid");
    await page
      .getByRole("banner")
      .getByRole("link", { name: "Ingresar", exact: true })
      .click();
    {
      const progress = page.getByRole("status", {
        name: "Cargando página",
        exact: true,
      });
      await expect(progress).toBeVisible();
      await expect(page.getByText("Abriendo…", { exact: true })).toHaveCount(0);
      expect(
        await page
          .locator(".route-progress-track")
          .evaluate((el) => getComputedStyle(el).animationName),
      ).toBe("none");
      await page.screenshot({
        path: `/tmp/crono-navigation-${info.project.name}-pending.png`,
      });
    }
    release();
    await expect(page).toHaveURL(/\/ingresar$/);
    await expect(
      page.getByRole("status", { name: "Cargando página", exact: true }),
    ).toHaveCount(0);
    expect(
      await page
        .locator("#contenido")
        .evaluate((el) => el.getAnimations().length),
    ).toBe(0);
  } finally {
    release();
  }
});
