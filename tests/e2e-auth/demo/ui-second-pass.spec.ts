import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
test("ingreso enfocado: sin menú interno, enlaces amplios y sin regla de alta", async ({
  page,
}) => {
  await page.goto("/ingresar");
  await expect(
    page.getByRole("navigation", {
      name: /Navegación principal|Navegación móvil/,
    }),
  ).toHaveCount(0);
  const rule = "Mínimo 10 caracteres. Una frase larga es mejor.";
  await expect(page.getByText(rule)).toHaveCount(0);
  async function expectWideLinks(names: string[]) {
    for (const name of names) {
      const link = page.getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  }
  // The login has two steps: «Olvidé mi contraseña» appears with the password.
  await expectWideLinks(["Crear cuenta", "Ver agenda de reuniones"]);
  await expect(
    page.getByRole("link", { name: "Olvidé mi contraseña", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Correo electrónico" })
    .fill("persona@cronounidos.invalid");
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
  await expect(page.getByLabel("Contraseña", { exact: true })).toBeVisible();
  await expectWideLinks([
    "Crear cuenta",
    "Olvidé mi contraseña",
    "Ver agenda de reuniones",
  ]);
  await page.getByRole("link", { name: "Crear cuenta", exact: true }).click();
  await expect(page.getByText(rule)).toBeVisible();
  await expect(
    page.getByText("Admin revisa tu cuenta, salvo que te hayan invitado."),
  ).toBeVisible();
});
test("detalle: teclado retorna al equipo y escritorio conserva agenda interactiva", async ({
  page,
}, info) => {
  await demoGoto(page, "/demo/cronograma");
  const first = page.getByRole("button", {
    name: /10:10 Alabanza y Adoración/,
  });
  await first.click();
  const detail = page.getByRole(
    info.project.name.startsWith("mobile") ? "dialog" : "region",
    { name: "Alabanza y Adoración", exact: true },
  );
  const team = detail.getByRole("button", { name: /Equipo ficticio/ });
  await team.click();
  await page.keyboard.press("Escape");
  await expect(detail).toBeVisible();
  await expect(team).toBeFocused();
  await page.screenshot({
    path: `/tmp/crono-ui-detail-${info.project.name}.png`,
    fullPage: true,
  });
  if (info.project.name.startsWith("desktop")) {
    await team.click();
    await expect(
      page.getByRole("region", { name: "Equipo ficticio", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: /10:00 Prueba de sonido/ }).click();
    await expect(
      page.getByRole("region", { name: "Prueba de sonido", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goForward();
    await expect(
      page.getByRole("region", { name: "Prueba de sonido", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cerrar detalles" }).click();
    await expect(
      page.getByRole("region", { name: "Prueba de sonido", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /10:00 Prueba de sonido/ }),
    ).toBeFocused();
  }
});

test("campos distinguibles y tipografía de entrada legible en ambos temas", async ({
  page,
}, info) => {
  function luminance(rgb: string) {
    const numbers = rgb
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map(Number)
      .map((x) => {
        const s = x / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
    return numbers[0] * 0.2126 + numbers[1] * 0.7152 + numbers[2] * 0.0722;
  }
  for (const theme of ["light", "dark"]) {
    // The selector now sits in «Mi cuenta» (signed-in only) and /ingresar
    // redirects signed-in users, so store the manual theme as the selector does.
    await page.goto("/ingresar");
    await page.evaluate((t) => localStorage.setItem("theme", t), theme);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(new RegExp(theme));
    const colors = await page
      .getByLabel("Correo electrónico", { exact: true })
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          border: s.borderTopColor,
          background: s.backgroundColor,
          font: parseFloat(s.fontSize),
        };
      });
    const a = luminance(colors.border),
      b = luminance(colors.background);
    expect(
      (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
    ).toBeGreaterThanOrEqual(3);
    expect(colors.font).toBeGreaterThanOrEqual(16);
    await page.screenshot({
      path: `/tmp/crono-ui-login-${info.project.name}-${theme}.png`,
      fullPage: true,
    });
  }
});
