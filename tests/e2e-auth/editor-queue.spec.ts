import { focusMove } from "../helpers/mobile-editor";
import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { emptyBlock } from "../../src/lib/editor/model";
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
for (const failure of [0, 1, 2]) {
  test(`cola del editor: múltiples movimientos y ${failure ? `rollback del guardado ${failure}` : "persistencia"}`, async ({
    page,
  }) => {
    const client = createClient(
      process.env.E2E_SUPABASE_URL!,
      process.env.E2E_PUBLISHABLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const session = await client.auth.signInWithPassword({
      email,
      password: process.env.E2E_TEST_PASSWORD!,
    });
    expect(session.error).toBeNull();
    const membership = await client
      .from("memberships")
      .select("org_id")
      .eq("user_id", session.data.user!.id)
      .eq("status", "approved")
      .single();
    expect(membership.error).toBeNull();
    const metadata = {
      title: "Cola E2E ficticia",
      date: "2026-11-19",
      startLocalTime: "10:00",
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
    const id = created.data.meetingId;
    const saved = await client.rpc("save_editor_snapshot", {
      p_meeting: id,
      p_expected_version: created.data.version,
      p_metadata: metadata,
      p_blocks: ["A", "B", "C"].map((name) => emptyBlock(name)),
    });
    expect(saved.error).toBeNull();
    const version = saved.data.version;
    await login(page);
    await page.goto(`/cronograma/${id}`);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered!: () => void;
    const started = new Promise<void>((resolve) => {
      entered = resolve;
    });
    let posts = 0;
    await page.route(`**/cronograma/${id}`, async (route) => {
      if (
        route.request().method() === "POST" &&
        route.request().headers()["next-action"]
      ) {
        const number = ++posts;
        if (number === 1) {
          entered();
          await gate;
        }
        if (number === failure) {
          await route.fulfill({
            status: 503,
            contentType: "text/plain",
            body: "Fallo de transporte E2E",
          });
          return;
        }
      }
      await route.continue();
    });
    const names = () =>
      page.locator(".editor-block .block-select strong").allTextContents();
    // El botón de guardar solo dice «Guardar ahora» mientras hay algo por
    // guardar; cuando la cola se vacía pasa a «Guardado ✓» deshabilitado
    // (editorSaveState en src/lib/editor/presentation.ts).
    const saveButton = (label: string) =>
      page.getByRole("button", { name: label, exact: true });
    // Cada movimiento cierra su menú y devuelve el foco al bloque movido; el
    // eco (menú cerrado + foco de vuelta) indica que la lista terminó de
    // reacomodarse. Sin esperarlo, el menú del bloque siguiente puede abrirse
    // mientras la fila todavía se mueve y el clic nunca estabiliza.
    const moveBlock = async (label: string, settledOn: string) => {
      await focusMove(page, label);
      await expect(page.locator("details.block-move-menu[open]")).toHaveCount(
        0,
      );
      await expect(
        page.locator(`summary[aria-label=${JSON.stringify(settledOn)}]`),
      ).toBeFocused();
    };
    try {
      await moveBlock("Mover A abajo", "Mover A");
      await started;
      await expect(saveButton("Guardar ahora")).toBeDisabled();
      await moveBlock("Mover B abajo", "Mover B");
      await moveBlock("Mover C arriba", "Mover C");
      const handle = page.getByRole("button", {
        name: "Arrastrar A",
        exact: true,
      });
      await handle.focus();
      await handle.press("Space");
      await handle.press("ArrowDown");
      await handle.press("Space");
      await expect.poll(names).toEqual(["C", "A", "B"]);
      await expect(
        page.getByText("Movimiento en cola:", { exact: false }),
      ).toBeVisible();
    } finally {
      release();
    }
    if (failure) {
      await expect(page.locator(".notice.error")).toBeVisible();
      if (failure === 1)
        await expect(page.locator(".notice.error")).toContainText(
          "movimientos pendientes también se descartaron",
        );
    } else {
      await expect.poll(() => posts).toBe(2);
    }
    if (failure) {
      // Un guardado fallido nunca se muestra como guardado (5473155): el
      // botón sigue en «Guardar ahora» (deshabilitado, nada nuevo que guardar)
      // y el estado avisa «Guardado sin confirmar» hasta recargar.
      await expect(page.getByText("Guardado sin confirmar")).toBeVisible();
      await expect(saveButton("Guardar ahora")).toBeDisabled();
      await expect(saveButton("Guardado ✓")).toHaveCount(0);
      // Los movimientos en cola se descartaron: el aviso «en cola» ya no vale.
      await expect(
        page.getByText("Movimiento en cola:", { exact: false }),
      ).toHaveCount(0);
    } else {
      // Con la cola vacía y el guardado terminado no queda nada que guardar:
      // el botón queda «Guardado ✓» deshabilitado.
      await expect(saveButton("Guardado ✓")).toBeVisible();
      await expect(saveButton("Guardado ✓")).toBeDisabled();
    }
    const expected =
      failure === 1
        ? ["A", "B", "C"]
        : failure === 2
          ? ["B", "A", "C"]
          : ["C", "A", "B"];
    await expect.poll(names).toEqual(expected);
    expect(posts).toBe(failure === 1 ? 1 : 2);
    const actual = await client.rpc("get_editor_snapshot", { p_meeting: id });
    expect(actual.error).toBeNull();
    expect(actual.data.version).toBe(
      version + (failure === 1 ? 0 : failure === 2 ? 1 : 2),
    );
    expect(actual.data.blocks.map((b: { name: string }) => b.name)).toEqual(
      expected,
    );
    await page.reload();
    await expect.poll(names).toEqual(expected);
    // A failed batch must not poison the next save or replay discarded moves.
    if (failure) {
      await page.unroute(`**/cronograma/${id}`);
      await focusMove(page, `Mover ${expected[0]} abajo`);
      // El movimiento nuevo se guarda solo: esperar «Guardado ✓» prueba que el
      // guardado de recuperación terminó en vez de quedar la cola trabada.
      await expect(saveButton("Guardado ✓")).toBeVisible();
      await expect(saveButton("Guardado ✓")).toBeDisabled();
      await page.reload();
      await expect.poll(names).toEqual([expected[1], expected[0], expected[2]]);
    }
  });
}
