import { test, expect } from "../helpers/local-browser";
import AxeBuilder from "@axe-core/playwright";
import { demoGoto } from "../helpers/demo-login";

// «Instalar app» lives in the sheet «Este dispositivo» of «Mi cuenta», which
// needs an approved member; the sheet is a modal dialog, so it is closed before
// navigating away from it.
async function openDevice(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: /Este dispositivo/ }).click();
  return page.getByRole("dialog");
}
async function closeDevice(page: import("@playwright/test").Page) {
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cerrar", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
const home = (page: import("@playwright/test").Page) =>
  page.getByRole("link", { name: /^Crono US/ }).first();

test("instalar muestra pasos, no instala por abrir y permite volver con Escape", async ({
  page,
}, info) => {
  await demoGoto(page, "/cuenta");
  const device = await openDevice(page);
  const button = device.getByRole("button", {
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
  await expect(guide).toContainText(
    "Suma un ícono para abrir Crono US. Necesita conexión igual.",
  );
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
  }) => {
    await demoGoto(page, "/cuenta");
    await (
      await openDevice(page)
    )
      .getByRole("button", { name: "Instalar app", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Cerrar guía", exact: true })
      .click();
    await closeDevice(page);
    await home(page).click();
    // With an approved session the logo goes to Inicio, not to the agenda.
    await expect(page).toHaveURL(/\/inicio$/);
    await expect(
      page.getByRole("heading", { name: "Inicio", level: 1 }),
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
    await page.goBack();
    const device = await openDevice(page);
    await expect(
      device.getByRole("button", { name: "Instalar app", exact: true }),
    ).toBeVisible();
    await device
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
  await demoGoto(page, "/cuenta");
  const device = await openDevice(page);
  await expect(page.getByRole("button", { name: /Vista/ })).toHaveCount(0);
  await device
    .getByRole("button", { name: "Instalar app", exact: true })
    .click();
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
  await demoGoto(page, "/cuenta");
  await (
    await openDevice(page)
  )
    .getByRole("button", { name: "Instalar app", exact: true })
    .click();
  const baseline = await page.evaluate(
    () =>
      (window as unknown as { __routeDurations: number[] }).__routeDurations
        .length,
  );
  await page.getByRole("button", { name: "Cerrar guía", exact: true }).click();
  await closeDevice(page);
  await home(page).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(
    page.getByRole("heading", { name: "Inicio", level: 1 }),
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
