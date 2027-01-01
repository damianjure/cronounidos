import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";
const email = "e2e-admin@cronounidos.invalid";
async function login(page: Page) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}
test("en vivo: vista escenario, 24 h, desvío legible y pantalla encendida", async ({
  page,
}, info) => {
  test.setTimeout(60000);
  // Headless Chrome may refuse a real screen lock: stub a granted one so the
  // console's acquire/release wiring is what gets exercised.
  await page.addInitScript(() => {
    const target = new EventTarget();
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: async () =>
          Object.assign(target, {
            released: false,
            type: "screen",
            release: async () => {
              target.dispatchEvent(new Event("release"));
            },
          }),
      },
    });
  });
  const client = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const auth = await client.auth.signInWithPassword({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
  });
  expect(auth.error).toBeNull();
  const membership = await client
    .from("memberships")
    .select("org_id")
    .eq("user_id", auth.data.user!.id)
    .single();
  expect(membership.error).toBeNull();
  const metadata = {
    title: `Escenario ${info.project.name}`,
    date: "2029-11-04",
    startLocalTime: "18:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await client.rpc("create_editor_meeting", {
    p_org: membership.data!.org_id,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  const meeting = snapshotSchema.parse(created.data);
  const published = await client.rpc("publish_editor_snapshot", {
    p_meeting: meeting.meetingId,
    p_expected_version: meeting.version,
    p_metadata: metadata,
    p_blocks: ["Apertura escenario", "Cierre escenario"].map((name) => ({
      ...emptyBlock(name),
      durationSeconds: 600,
      liveNote: name === "Cierre escenario" ? "Agradecer y despedir" : "",
    })),
  });
  expect(published.error).toBeNull();
  await login(page);
  await page.goto(`/en-vivo/${meeting.meetingId}`);
  await page
    .getByRole("button", {
      name: "Iniciar reunión",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Confirmar inicio", exact: true })
    .click();
  const focus = page.getByRole("region", { name: "Actividad en curso" });
  await expect(
    focus.getByRole("heading", { name: "Apertura escenario", exact: true }),
  ).toBeVisible();
  // Desde el 04/11 el aviso es un ícono con nombre accesible, no texto.
  await expect(
    page.getByRole("img", { name: "Pantalla siempre encendida" }),
  ).toBeVisible();
  // The fixed action bar must not widen the page on a phone.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  // Ahora and Sigue are highlighted cards with a written label, not color only.
  await expect(focus.locator(".live-tag")).toHaveText("Ahora");
  const nextCard = page.getByRole("region", { name: "Próxima actividad" });
  await expect(nextCard).toContainText("Cierre escenario");
  await expect(nextCard.locator(".live-tag")).toContainText(
    /Sigue · \d{2}:\d{2}/,
  );
  // Planning sees the short live indication; nobody is assigned here yet.
  // Desde el rediseño del 04/11 la indicación se lee en la hoja del menú ⋮,
  // no dentro de la tarjeta «Sigue».
  await page.getByRole("button", { name: "Más acciones", exact: true }).click();
  await page
    .getByRole("menuitem", {
      name: "Ver indicación de la actividad",
      exact: true,
    })
    .click();
  const indication = page.getByRole("dialog", {
    name: "Indicación de la actividad",
    exact: true,
  });
  await expect(indication).toContainText("Sigue · Cierre escenario");
  await expect(indication).toContainText("Agradecer y despedir");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(nextCard).toContainText("Sin responsables asignados.");
  if (info.project.name === "mobile-auth") {
    const plan = page.locator("details.live-plan-fold");
    await expect(plan).not.toHaveAttribute("open");
    await plan.locator("summary").first().click();
    await expect(plan).toHaveAttribute("open", "");
  }
  await expect(
    page.locator('.live-row[data-focus="now"]', {
      hasText: "Apertura escenario",
    }),
  ).toBeVisible();
  // Planificada 18:00 en 2029: el inicio real se lee como otro día. Desde el
  // 04/11 (00c5401) es una etiqueta de texto sin nombre accesible propio.
  await expect(focus.getByText("Programada para otro día")).toBeVisible();
  await expect(focus).toContainText(/quedan \d+:\d{2} de 10 min/);
  await expect(page.locator("body")).not.toContainText(/a\. ?m\.|p\. ?m\./);
  const more = page.getByRole("button", {
    name: "Más acciones",
    exact: true,
  });
  const trigger = page.getByRole("menuitem", {
    name: "Vista escenario",
    exact: true,
  });
  // A message to the stage from the console, shown until removed.
  await page.getByRole("button", { name: "Más acciones", exact: true }).click();
  await page
    .getByRole("menuitem", { name: "Enviar mensaje", exact: true })
    .click();
  await page.getByRole("button", { name: "Ir cerrando", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Mensaje", exact: true }),
  ).toHaveValue("Ir cerrando");
  await page
    .getByRole("button", { name: "Mostrar en escenario", exact: true })
    .click();
  await expect(page.locator(".live-stage-message")).toContainText(
    "Mensaje en escenario: «Ir cerrando»",
  );
  // La hoja del mensaje queda abierta para mandar otra cosa; se cierra para
  // volver a la consola y abrir la vista escenario.
  await page
    .getByRole("dialog", { name: "Enviar mensaje", exact: true })
    .getByRole("button", { name: "Cerrar", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await more.click();
  await trigger.click();
  const stage = page.getByRole("dialog", { name: "Apertura escenario" });
  await expect(stage).toBeVisible();
  await expect(stage).toContainText("Ahora");
  await expect(
    stage.getByRole("status", { name: "Mensaje de la consola" }),
  ).toContainText("Ir cerrando");
  // Since 09/12 the stage's «Sigue» card shows the next block's indication to
  // whoever can open «Ver indicación de la actividad».
  await expect(stage).toContainText("Agradecer y despedir");
  await expect(stage).toContainText(/Sigue · \d{2}:\d{2}.*Cierre escenario/s);
  await expect(
    stage.getByRole("button", { name: "Salir de vista escenario" }),
  ).toBeFocused();
  // The button that moves on is in sight from the start (owner, 28/12/2026).
  const advance = stage.getByRole("button", {
    name: /^(Finalizar y avanzar|Siguiente: .+)$/,
    exact: true,
  });
  await expect(
    stage.getByRole("button", { name: "Controles", exact: true }),
  ).toHaveCount(0);
  // Lying down, the message has its own row: «Sigue» used to cover it. A trial
  // click only passes if nothing is on top (29/12/2026).
  const upright = page.viewportSize()!;
  await page.setViewportSize({ width: 780, height: 360 });
  await stage
    .getByRole("status", { name: "Mensaje de la consola" })
    .click({ trial: true });
  await expect(advance).toBeInViewport({ ratio: 1 });
  await page.setViewportSize(upright);
  await advance.click();
  const moved = page.getByRole("dialog", { name: "Cierre escenario" });
  await expect(moved).toBeVisible();
  // The ⋮ works from here too, and what it opens is drawn above the stage: a
  // click only lands if nothing covers it (owner, 29/12/2026). Closing it leaves
  // the stage open, also after moving on, when Next rewrites the history entry.
  const stageMore = moved.getByRole("button", {
    name: "Más acciones",
    exact: true,
  });
  await stageMore.click();
  await expect(
    page.getByRole("menuitem", { name: "Vista escenario", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("menuitem", { name: "Enviar mensaje", exact: true })
    .click();
  const fromStage = page.getByRole("dialog", {
    name: "Enviar mensaje",
    exact: true,
  });
  await fromStage.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(fromStage).toHaveCount(0);
  await expect(moved).toBeVisible();
  // And a wrong tap is undone without leaving.
  await moved
    .getByRole("button", { name: "Más acciones", exact: true })
    .click();
  await page.getByRole("menuitem", { name: /^Volver a «.+»$/ }).click();
  await expect(stage).toBeVisible();
  await advance.click();
  await expect(moved).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(more).toBeFocused();
  // «Quitar del escenario» vive en la hoja del mensaje: se vuelve a abrir.
  await page.getByRole("button", { name: "Más acciones", exact: true }).click();
  await page
    .getByRole("menuitem", { name: "Enviar mensaje", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Quitar del escenario", exact: true })
    .click();
  await expect(page.locator(".live-stage-message")).toHaveCount(0);
  // Close it: a live left running leads Inicio for everybody in later specs.
  const live = await client
    .from("meeting_live_state")
    .select("version")
    .eq("meeting_id", meeting.meetingId)
    .single();
  expect(live.error).toBeNull();
  const closed = await client.rpc("transition_live", {
    p_meeting: meeting.meetingId,
    p_version: live.data!.version,
    p_request: crypto.randomUUID(),
    p_command: "close",
  });
  expect(closed.error).toBeNull();
});
