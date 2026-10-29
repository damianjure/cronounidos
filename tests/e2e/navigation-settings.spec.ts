import { test, expect } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "../helpers/local-browser";
async function settings(page: Page, mobile: boolean) {
  if (mobile)
    await page
      .getByRole("navigation", { name: "Navegación móvil" })
      .getByRole("link", { name: "Más", exact: true })
      .click();
  await page
    .getByRole("navigation", {
      name: mobile ? "Más opciones" : "Navegación principal",
      exact: true,
    })
    .getByRole("link", { name: "Configuración", exact: true })
    .click();
}
test("navegación gráfica: espera real, sin Abriendo, sin bloquear clicks y con movimiento reducido", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let release!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  await page.route("**/configuracion**", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/demo/cronograma");
    if (info.project.name === "mobile")
      await page
        .getByRole("navigation", { name: "Navegación móvil" })
        .getByRole("link", { name: "Más", exact: true })
        .click();
    const nav = page.getByRole("navigation", {
      name:
        info.project.name === "mobile"
          ? "Más opciones"
          : "Navegación principal",
      exact: true,
    });
    const link = nav.getByRole("link", { name: "Configuración", exact: true });
    await link.click();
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
    await expect(
      page.getByRole("heading", { name: "Configuración", exact: true }),
    ).toBeVisible();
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
test("instalar muestra pasos, no instala por abrir y permite volver con Escape", async ({
  page,
}, info) => {
  await page.goto("/configuracion");
  const button = page.getByRole("button", {
    name: "Instalar app",
    exact: true,
  });
  await expect(
    page.getByRole("banner").getByRole("button", { name: /Vista/ }),
  ).toHaveCount(0);
  await button.click();
  const guide = page.getByRole("region", {
    name: "Instalar Crono US, paso a paso",
  });
  await expect(guide).toBeFocused();
  await expect(guide).toContainText("No cambia tu cuenta ni tus permisos");
  await page.getByLabel("Ver pasos para").selectOption("ios");
  await expect(guide).toContainText("Abrí esta dirección en Safari.");
  await page.getByLabel("Ver pasos para").selectOption("android");
  await expect(guide).toContainText("Abrí esta dirección en Chrome.");
  await expect(guide.locator("ol").first()).toHaveCSS(
    "list-style-type",
    "decimal",
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `/tmp/crono-navigation-${info.project.name}-settings.png`,
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await expect(guide).toHaveCount(0);
  await expect(button).toBeFocused();
});
for (const outcome of ["accepted", "dismissed", "error"] as const)
  test(`instalador nativo simulado: ${outcome}, captura global y confirmación sin falsos positivos`, async ({
    page,
  }, info) => {
    await page.goto("/configuracion");
    await page
      .getByRole("button", { name: "Instalar app", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Cerrar guía", exact: true })
      .click();
    await page.locator('a[href="/cronograma"]:visible').first().click();
    await expect(
      page.getByRole("heading", { name: "Espacio del equipo", exact: true }),
    ).toBeVisible();
    await page.evaluate((result) => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(window, { __installCalls: 0 });
      Object.assign(event, {
        prompt: async () => {
          (window as unknown as { __installCalls: number }).__installCalls++;
          if (result === "error") throw Error("test-only");
        },
        userChoice: Promise.resolve({
          outcome: result === "accepted" ? "accepted" : "dismissed",
        }),
      });
      window.dispatchEvent(event);
    }, outcome);
    await settings(page, info.project.name === "mobile");
    await page
      .getByRole("button", { name: "Instalar app", exact: true })
      .click();
    expect(
      await page.evaluate(
        () => (window as unknown as { __installCalls: number }).__installCalls,
      ),
    ).toBe(0);
    await page
      .getByRole("button", { name: "Continuar con instalación", exact: true })
      .click();
    const message =
      outcome === "accepted"
        ? "Solicitud aceptada."
        : outcome === "dismissed"
          ? "Cancelaste la instalación."
          : "El navegador no pudo abrir el instalador.";
    await expect(page.getByRole("status")).toContainText(message);
    expect(
      await page.evaluate(
        () => (window as unknown as { __installCalls: number }).__installCalls,
      ),
    ).toBe(1);
    await expect(
      page.getByRole("button", {
        name: "Continuar con instalación",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByText(
        "Crono US está instalada o abierta como aplicación en este dispositivo.",
        { exact: true },
      ),
    ).toHaveCount(0);
    if (outcome === "accepted") {
      await page.evaluate(() =>
        window.dispatchEvent(new Event("appinstalled")),
      );
      await expect(page.getByRole("status")).toContainText(
        "Crono US está instalada",
      );
    }
  });

test("standalone: no ofrece vista desktop y reconoce app instalada sin volver a instalar", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const media = original(query);
      if (query === "(display-mode: standalone)")
        return {
          ...media,
          matches: true,
          addEventListener: () => {},
          removeEventListener: () => {},
        };
      return media;
    };
  });
  await page.goto("/configuracion");
  await expect(page.getByRole("button", { name: /Vista/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Instalar app", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Crono US está instalada",
  );
  await expect(
    page.getByRole("button", {
      name: "Continuar con instalación",
      exact: true,
    }),
  ).toHaveCount(0);
});

test("transición normal: anima la llegada sin agregar espera ni recrear formularios", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Object.assign(window, { __routeDurations: [] });
    Element.prototype.animate = function (frames, options) {
      if (this.id === "contenido")
        (
          window as unknown as { __routeDurations: number[] }
        ).__routeDurations.push(
          typeof options === "number" ? options : (options?.duration as number),
        );
      return animate.call(this, frames, options);
    };
  });
  await page.goto("/configuracion");
  await page.getByRole("button", { name: "Instalar app", exact: true }).click();
  const baseline = await page.evaluate(
    () =>
      (window as unknown as { __routeDurations: number[] }).__routeDurations
        .length,
  );
  await page.locator('a[href="/cronograma"]:visible').first().click();
  await expect(
    page.getByRole("heading", { name: "Espacio del equipo", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __routeDurations: number[] }).__routeDurations
            .length,
      ),
    )
    .toBeGreaterThan(baseline);
  const durations = await page.evaluate(
    () =>
      (window as unknown as { __routeDurations: number[] }).__routeDurations,
  );
  expect(durations.every((value) => value === 160)).toBe(true);
});
