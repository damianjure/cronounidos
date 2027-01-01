import { test, expect } from "../../helpers/local-browser";
import { demoGoto } from "../../helpers/demo-login";
import {
  focusMove,
  openFirstActivityEditor,
  privateNote,
} from "../../helpers/mobile-editor";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { addFreeTime, openActivityPicker } from "../../helpers/editor-add";

// The detail groups its sections in tabs: Datos · Personas · Más, plus Canciones,
// Mensaje or Anuncios as the activity asks.
const tab = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Secciones de la actividad" })
    .getByRole("button", { name, exact: true });
// The activity's own fields in the detail («Datos» tab).
const activityDetail = (page: Page) =>
  page.locator('[data-detail-section="activity"]');

test.beforeEach(async ({ page }, info) => {
  test.skip(
    !info.project.name.startsWith("desktop"),
    "El rediseño móvil está fuera de esta entrega.",
  );
  await demoGoto(page, "/demo/editor");
  await expect(
    page.getByText("Demostración con datos ficticios", { exact: true }),
  ).toBeVisible();
});

// «Agregar aquí» vive como <li class="editor-insert-row"> entre bloques (E19):
// no es un bloque ni un destino de arrastre, así que los conteos y los índices
// miran solo las filas de actividad.
const blockRows = (page: Page) =>
  page.locator(".editor-timeline > li:not(.editor-insert-row)");

test("selector guiado: cancelar no crea y confirmar crea con nombre y duración", async ({
  page,
}) => {
  const rows = blockRows(page);
  await expect(rows).toHaveCount(4);
  await expect(
    page.locator(".editor-timeline > li.editor-insert-row"),
  ).toHaveCount(3);
  const dialog = await openActivityPicker(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Buscar tipo de actividad")).toBeFocused();
  await dialog.getByRole("button", { name: /Actividad personalizada/ }).click();
  await dialog.getByLabel("Nombre de la actividad").fill("Cierre técnico");
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(rows).toHaveCount(4);
  await openActivityPicker(page);
  await dialog.getByLabel("Buscar tipo de actividad").fill("mensaje");
  await dialog.getByRole("button", { name: /Mensaje/ }).click();
  await expect(dialog.getByLabel("Nombre de la actividad")).toHaveValue(
    "Mensaje",
  );
  await dialog.getByLabel("Nombre de la actividad").fill("Mensaje del domingo");
  await dialog.getByLabel("Duración inicial, minutos").fill("12.5");
  await dialog
    .getByRole("button", { name: "Crear actividad", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(rows).toHaveCount(5);
  await expect(rows.last()).toContainText("Mensaje del domingo");
  await expect(
    page.getByLabel("Duración (minutos)", { exact: true }),
  ).toHaveValue("12.5");
  // The quick-add field at the end of the list shares this label (#409):
  // read the name from the activity detail.
  await expect(
    activityDetail(page).getByLabel("Nombre de la actividad", { exact: true }),
  ).toHaveValue("Mensaje del domingo");
});

test("búsqueda de biblioteca conserva selección y permite quitarla con filtro activo", async ({
  page,
}) => {
  await blockRows(page).nth(1).locator(".block-select").click();
  // Songs are loaded in the Setlist since 29/12/2026: links keep the picker.
  await tab(page, "Más").click();
  const choices = page.locator('details[data-detail-section="resources"]');
  await choices.locator("summary").first().click();
  await choices
    .getByRole("button", { name: "Agregar Enlace de ejemplo", exact: true })
    .click();
  const search = choices.getByLabel("Buscar en Recursos y enlaces");
  await search.fill("no existe");
  await expect(
    choices.getByText("Sin coincidencias. Probá otra búsqueda."),
  ).toBeVisible();
  await expect(choices.locator(".selection-row")).toContainText(
    "Enlace de ejemplo",
  );
  await choices
    .getByRole("button", { name: "Quitar Enlace de ejemplo", exact: true })
    .click();
  await search.fill("ejemplo");
  await expect(
    choices.getByRole("button", {
      name: "Agregar Enlace de ejemplo",
      exact: true,
    }),
  ).toBeVisible();
});

test("salir con cambios advierte, guardar elimina el aviso y las notas no se pierden al navegar", async ({
  page,
}) => {
  await (await privateNote(page)).fill("Nota ficticia pendiente");
  await tab(page, "Personas").click();
  await tab(page, "Datos").click();
  await expect(
    page.getByLabel("Nota para Coordinación", { exact: true }),
  ).toHaveValue("Nota ficticia pendiente");
  // El aviso de salida por enlace es el diálogo propio (antes `window.confirm`):
  // el clic se cancela y pregunta; «Seguir editando» deja todo como estaba.
  const leaveDialog = page.getByRole("alertdialog", {
    name: "¿Cerrar sin guardar?",
  });
  const logo = page.locator("a.logo:visible").first();
  await logo.click();
  await expect(leaveDialog).toBeVisible();
  await expect(leaveDialog).toContainText(
    "Hay cambios sin guardar o un guardado en curso.",
  );
  await leaveDialog
    .getByRole("button", { name: "Seguir editando", exact: true })
    .click();
  await expect(leaveDialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/demo\/editor$/);
  await expect(
    page.getByLabel("Nota para Coordinación", { exact: true }),
  ).toHaveValue("Nota ficticia pendiente");
  const dialogSeen = page.waitForEvent("dialog");
  const reload = page.evaluate(() => window.location.reload());
  const dialog = await dialogSeen;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  await reload;
  await expect(
    page.getByLabel("Nota para Coordinación", { exact: true }),
  ).toHaveValue("Nota ficticia pendiente");
  await page
    .getByRole("button", { name: "Guardar ahora", exact: true })
    .click();
  await expect(
    page.locator("[data-sonner-toast]").filter({ hasText: "Cambio simulado" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "+ Nota para Coordinación", exact: true }),
  ).toBeVisible();
  // «Cerrar sin guardar» sí navega fuera del editor cuando hay cambios sin guardar.
  await (await privateNote(page)).fill("Otra nota");
  await logo.click();
  await leaveDialog
    .getByRole("button", { name: "Cerrar sin guardar", exact: true })
    .click();
  await expect(page).not.toHaveURL(/\/demo\/editor$/);
});

test("desktop claro/oscuro: selector accesible y sin desbordes", async ({
  page,
}, info) => {
  for (const theme of ["light", "dark"]) {
    await page.emulateMedia({
      colorScheme: theme as "light" | "dark",
      reducedMotion: "reduce",
    });
    const dialog = await openActivityPicker(page);
    await expect(dialog).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`selector-${theme}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("fin planificado identifica el cambio de día", async ({ page }) => {
  await page.locator(".editor-metadata > summary").click();
  await page.getByLabel("Hora de inicio", { exact: true }).fill("23:50");
  await expect(page.locator(".editor-metadata > summary")).toContainText(
    "00:55 (19/10/2026)",
  );
});

test("arrastre anticipa el destino, mantiene legibilidad y respeta movimiento reducido", async ({
  page,
}) => {
  const rows = blockRows(page);
  const handle = page.getByRole("button", {
    name: "Arrastrar Prueba de sonido",
    exact: true,
  });
  // Keep both rows away from the viewport edges: near the bottom the drag
  // auto-scrolls the page and the card ends up past its target.
  await rows.first().evaluate((row) => row.scrollIntoView({ block: "center" }));
  const from = (await handle.boundingBox())!;
  const to = (await rows.nth(1).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  try {
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
      steps: 15,
    });
    await expect(rows.first()).toHaveAttribute("data-dragging", "true");
    await expect(rows.first()).toHaveCSS("opacity", "0.88");
    await expect(rows.nth(1)).toHaveClass(/keyboard-target/);
    await expect
      .poll(() =>
        rows.nth(1).evaluate((row) => getComputedStyle(row).transform),
      )
      .not.toBe("none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(rows.nth(1)).toHaveCSS("transition-duration", "0s");
  } finally {
    await page.mouse.up();
  }
  await expect(rows.first()).toContainText("Alabanza y Adoración");
});

test("arrastre con teclado salta las filas «Agregar aquí» y cae en un bloque", async ({
  page,
}) => {
  const rows = blockRows(page);
  await expect(rows.first()).toContainText("Prueba de sonido");
  const handle = page.getByRole("button", {
    name: "Arrastrar Prueba de sonido",
    exact: true,
  });
  await handle.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(rows.nth(1)).toContainText("Prueba de sonido");
  await expect(rows.first()).toContainText("Alabanza");
  await expect(rows).toHaveCount(4);
  await expect(
    page.locator(".editor-timeline > li.editor-insert-row"),
  ).toHaveCount(3);
});

test("desktop ancho: filas compactas y detalle legible en ambos temas", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const row = blockRows(page).first();
    expect((await row.boundingBox())!.height).toBeLessThan(110);
    expect(
      (await page.locator(".block-detail").boundingBox())!.width,
    ).toBeGreaterThan(360);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`editor-desktop-${theme}.png`),
      fullPage: true,
    });
  }
});

test("controles no se superponen y opciones avanzadas es la última sección", async ({
  page,
}) => {
  await activityDetail(page)
    .getByLabel("Nombre de la actividad", { exact: true })
    .fill(
      "Prueba de sonido y repaso musical con todos los equipos de la celebración",
    );
  for (const width of [1100, 1280, 1450, 1600]) {
    await page.setViewportSize({ width, height: 1000 });
    const row = blockRows(page).first();
    const boxes = await row
      .locator(
        ":scope > button, :scope > .planned-time, :scope > .duration-field, :scope > .block-move-menu",
      )
      .evaluateAll((elements) =>
        elements.map((e) => {
          const r = e.getBoundingClientRect();
          return {
            name: e.classList.contains("block-move-menu")
              ? "block-move-menu"
              : e.classList[0],
            left: r.left,
            right: r.right,
            top: r.top,
            bottom: r.bottom,
          };
        }),
      );
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i],
          b = boxes[j];
        // The 44px areas of the name and the duration grow over the line of the
        // time on purpose: what each one answers to is checked below.
        if (
          [a.name, b.name].includes("block-select") &&
          [a.name, b.name].some((name) =>
            ["planned-time", "duration-field"].includes(name),
          )
        )
          continue;
        expect(
          a.right <= b.left ||
            b.right <= a.left ||
            a.bottom <= b.top ||
            b.bottom <= a.top,
          `${a.name} / ${b.name} at ${width}`,
        ).toBe(true);
      }
    // Each of those two still answers in the middle of its own text.
    for (const selector of [".block-name-line strong", ".duration-field"])
      expect(
        await row.locator(selector).evaluate((element) => {
          const r = element.getBoundingClientRect();
          const hit = document.elementFromPoint(
            r.left + r.width / 2,
            r.top + r.height / 2,
          );
          return hit?.closest("button") === element.closest("button");
        }),
        `${selector} at ${width}`,
      ).toBe(true);
    // Two bare lines with a whole 44px area around them.
    await expect(row.locator(".drag-handle")).toHaveCSS("min-width", "44px");
    await expect(row.locator(".drag-handle")).toHaveCSS("min-height", "44px");
    expect(
      (await row.locator(".duration-field").boundingBox())!.width,
    ).toBeLessThanOrEqual(64);
  }
  const sections = page.locator(
    '.block-detail [data-detail-tab="mas"] > details',
  );
  await expect(sections.last().locator(":scope > summary")).toHaveText(
    /^Actividades en simultáneo/,
  );
  await expect(sections.last()).toBeHidden();
  await tab(page, "Más").click();
  await expect(sections.last()).toBeVisible();
});

test("tiempo libre: fila gris «LIBRE», suma su duración y panel acotado", async ({
  page,
}) => {
  const rows = blockRows(page);
  await expect(rows).toHaveCount(4);
  await addFreeTime(page);
  await expect(rows).toHaveCount(5);
  const free = rows.last();
  await expect(free).toHaveClass(/is-free/);
  await expect(free).toContainText("Libre: Tiempo libre");
  await expect(free).toContainText("Sin actividad");
  // It counts like any activity: 65 + 5 minutes.
  await expect(page.locator(".editor-metadata > summary")).toContainText(
    "1 h 10 min",
  );
  await expect(page.locator(".editor-metadata > summary")).toContainText(
    "11:10",
  );
  await expect(page.getByLabel("Nombre (opcional)")).toHaveValue(
    "Tiempo libre",
  );
  for (const hidden of [
    "Equipo principal",
    "Nota para Coordinación",
    "Indicación para en vivo",
    // The public agenda is chosen when publishing.
    "Mostrar en el enlace público como «Libre»",
  ])
    await expect(page.getByLabel(hidden, { exact: true })).toHaveCount(0);
  await expect(page.getByText(/^Responsables \(/)).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Secciones de la actividad" }),
  ).toBeHidden();
  // A blank name falls back to «Tiempo libre».
  await page.getByLabel("Nombre (opcional)").fill("");
  await page.getByLabel("Nombre (opcional)").blur();
  await expect(page.getByLabel("Nombre (opcional)")).toHaveValue(
    "Tiempo libre",
  );
  // It moves like any activity.
  await focusMove(page, "Mover Tiempo libre arriba");
  await expect(rows.nth(3)).toHaveClass(/is-free/);
  expect(
    (
      await new AxeBuilder({ page })
        .include(".editor-timeline")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
});

test("responsables: un toque agrega y saca, invitado de una sola vez y crear persona", async ({
  page,
}) => {
  await tab(page, "Personas").click();
  const section = page.locator('[data-detail-section="team"]');
  const count = section.locator("summary");
  // People are listed without typing; one tap adds, another one removes.
  const alex = section.getByRole("button", { name: /Alex Ejemplo/ }).first();
  await alex.click();
  await expect(count).toContainText("Responsables (1)");
  await expect(alex).toHaveAttribute("aria-pressed", "true");
  await alex.click();
  await expect(count).toContainText("Responsables (0)");
  await alex.click();
  // The search narrows the list, accent and case insensitive.
  const field = section.getByRole("searchbox", { name: "Buscar persona" });
  await field.fill("ALEX");
  await expect(alex).toBeVisible();
  // A one-time guest: no person, labelled «Invitado». The button is in sight
  // without typing, and takes along what the search already had.
  await field.fill("");
  const add = section.getByRole("button", {
    name: "Sumar a alguien sin cuenta",
  });
  await expect(add).toBeVisible();
  await field.fill("Pr. Juan Ficticio");
  await add.click();
  const fullName = section.getByLabel("Nombre y apellido", { exact: true });
  await expect(fullName).toHaveValue("Pr. Juan Ficticio");
  await expect(fullName).toBeFocused();
  // «Cancelar» goes back to the search as it was.
  await section.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(field).toHaveValue("Pr. Juan Ficticio");
  await expect(add).toBeFocused();
  await add.click();
  await section.getByRole("button", { name: "Sumar", exact: true }).click();
  await expect(section).toContainText("Invitado");
  await expect(count).toContainText("Responsables (2)");
  // The guest role is free text, not limited to team roles.
  await page.getByLabel("Función de Pr. Juan Ficticio").fill("Expositor");
  await expect(page.getByLabel("Función de Pr. Juan Ficticio")).toHaveValue(
    "Expositor",
  );
  // Creating a person also adds them.
  await field.fill("Rocío Nueva Persona");
  await add.click();
  await section
    .getByRole("radio", { name: /Guardar en el directorio/ })
    .check();
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue(
    "Rocío Nueva",
  );
  await expect(page.getByLabel("Apellido", { exact: true })).toHaveValue(
    "Persona",
  );
  await section.getByRole("button", { name: "Sumar", exact: true }).click();
  await expect(count).toContainText("Responsables (3)");
  // The same guest twice is refused and the form stays with the name.
  await add.click();
  await fullName.fill("pr. juan ficticio");
  await fullName.press("Enter");
  await expect(fullName).toHaveValue("pr. juan ficticio");
  await expect(count).toContainText("Responsables (3)");
  await section.getByRole("button", { name: "Cancelar", exact: true }).click();
  await field.fill("rocio");
  await expect(
    section.getByRole("button", { name: /Rocío Nueva Persona/ }).first(),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    (
      await new AxeBuilder({ page })
        .include('[data-detail-section="team"]')
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
});

test("invitado: «Guardar en el directorio» lo reemplaza por un responsable del directorio", async ({
  page,
}) => {
  await tab(page, "Personas").click();
  const section = page.locator('[data-detail-section="team"]');
  const field = section.getByRole("searchbox", { name: "Buscar persona" });
  await field.fill("Pr. Juan Ficticio");
  await section
    .getByRole("button", { name: "Sumar a alguien sin cuenta" })
    .click();
  await section.getByRole("button", { name: "Sumar", exact: true }).click();
  await expect(section.getByText("Invitado", { exact: true })).toBeVisible();
  await page
    .getByRole("button", {
      name: "Guardar en el directorio a Pr. Juan Ficticio",
    })
    .click();
  await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue(
    "Pr. Juan",
  );
  await expect(page.getByLabel("Apellido", { exact: true })).toHaveValue(
    "Ficticio",
  );
  await page
    .getByRole("button", { name: "Crear y reemplazar", exact: true })
    .click();
  // Same count: the guest became a responsible person.
  await expect(section.locator("summary")).toContainText("Responsables (1)");
  await expect(section.getByText("Invitado", { exact: true })).toHaveCount(0);
  await expect(section).toContainText("Confirmación pendiente al guardar");
  await field.fill("juan fic");
  await expect(
    section.getByRole("button", { name: /Pr\. Juan Ficticio/ }).first(),
  ).toHaveAttribute("aria-pressed", "true");
});

// Plan UI/UX 17/12/2026, tanda 5: minutos de a 5 y «Bajar» desde el menú «···».
test("«−» y «+» mueven los minutos de a 5 y «Bajar» sale del menú «···» del detalle", async ({
  page,
}) => {
  await openFirstActivityEditor(page, false);
  const minutes = page.getByLabel("Duración (minutos)", { exact: true });
  await minutes.fill("12");
  await page
    .getByRole("button", { name: "Sumar 5 minutos", exact: true })
    .click();
  await expect(minutes).toHaveValue("15");
  await page
    .getByRole("button", { name: "Quitar 5 minutos", exact: true })
    .click();
  await expect(minutes).toHaveValue("10");
  const name = await activityDetail(page)
    .getByLabel("Nombre de la actividad", { exact: true })
    .inputValue();
  await page
    .locator('.block-detail summary[aria-label="Más acciones de actividad"]')
    .click();
  await page
    .locator(".block-menu .overflow-menu-panel")
    .getByRole("button", { name: `Mover ${name} abajo`, exact: true })
    .click();
  await expect(blockRows(page).nth(1)).toContainText(name);
});
