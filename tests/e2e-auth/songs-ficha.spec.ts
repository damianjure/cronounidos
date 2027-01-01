import { createClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "../helpers/local-browser";

async function login(page: Page) {
  await page.goto("/ingresar");
  await page
    .getByLabel("Correo electrónico", { exact: true })
    .fill("e2e-admin@cronounidos.invalid");
  await page
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

/** Twelve fictitious songs: one full page of ten plus a second one. */
async function seedSongs(prefix: string) {
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const { data: org, error } = await service
    .from("organizations")
    .select("id")
    .eq("slug", "crono-e2e")
    .single();
  if (error) throw error;
  const inserted = await service.from("songs").insert(
    Array.from({ length: 12 }, (_, i) => ({
      org_id: org.id,
      title: `${prefix} ${String(i + 1).padStart(2, "0")}`,
    })),
  );
  if (inserted.error) throw inserted.error;
  return { service, orgId: org.id };
}

test("canciones: la ficha abre, navega, edita y vuelve sin perder el scroll", async ({
  page,
}, info) => {
  const prefix = `QA Ficha ${info.project.name}-${Date.now()}`;
  const { service, orgId } = await seedSongs(prefix);
  await login(page);
  const list = "/recursos?tab=canciones&q=" + encodeURIComponent(prefix);
  await page.goto(list);
  const rows = page.locator("li.song-row");
  const open = page.locator(".song-open");
  // On a computer the song is a column beside the list: there is always one
  // open (the first), and it has no close button.
  const column = info.project.name === "desktop-auth";
  const sheet = page.locator(
    column ? "aside.detail-sheet" : "dialog.detail-sheet",
  );
  const sheetTitle = sheet.getByRole("heading", { level: 2 });
  await expect(rows).toHaveCount(10);
  if (column) {
    await expect(sheetTitle).toHaveText(`${prefix} 01`);
    await expect(page).toHaveURL(/song=/);
    await expect(
      sheet.getByRole("button", { name: "Cerrar detalles" }),
    ).toHaveCount(0);
  } else await expect(open).toHaveCount(0);

  const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
  const shifts: Record<string, [number, number]> = {};
  /** Clicks a link already in view and records the scroll before and after. */
  async function keepsScroll(
    step: string,
    target: ReturnType<Page["locator"]>,
    done: () => Promise<void>,
  ) {
    await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const before = await scrollY();
    await target.click();
    await done();
    // Next restores or moves the scroll after the new tree is committed.
    await page.waitForLoadState("networkidle");
    const after = await scrollY();
    shifts[step] = [before, after];
    expect.soft(Math.abs(after - before), step).toBeLessThanOrEqual(2);
  }

  const row = rows.filter({ hasText: `${prefix} 06` });
  const summary = row.locator(".song-summary");
  await keepsScroll("abrir", summary, () =>
    expect(sheetTitle).toHaveText(`${prefix} 06`),
  );
  await expect(open).toHaveCount(1);
  await expect(summary).toHaveAttribute("aria-expanded", "true");
  await expect(page).toHaveURL(/song=.*ficha=letra|ficha=letra.*song=/);
  const songUrl = page.url();

  const close = () =>
    sheet.getByRole("button", { name: "Cerrar detalles" }).click();
  const tabLink = (name: string) =>
    sheet.getByRole("link", { name, exact: true });
  for (const tab of ["Acordes", "Link", "Historial", "Letra"]) {
    await tabLink(tab).click();
    await expect(tabLink(tab)).toHaveAttribute("aria-current", "page");
    await expect(open).toHaveCount(1);
  }

  if (!column) {
    // Back closes the sheet, whatever tab was open, and the list stays put.
    await page.goBack();
    await expect(sheet).toHaveCount(0);
    await expect(page).not.toHaveURL(/song=/);
    await expect(rows).toHaveCount(10);

    // So does the close button.
    await keepsScroll("reabrir", summary, () => expect(sheet).toHaveCount(1));
    await close();
    await expect(sheet).toHaveCount(0);
  }

  // Another song opens in its own sheet, or takes the place in the column.
  const other = rows.filter({ hasText: `${prefix} 07` });
  await other.locator(".song-summary").click();
  await expect(sheetTitle).toHaveText(`${prefix} 07`);
  await expect(open).toHaveCount(1);
  await expect(rows).toHaveCount(10);
  if (!column) {
    await close();
    await expect(sheet).toHaveCount(0);
  }

  // Direct link, including the tab; closing it leaves the list.
  await page.goto(songUrl.replace("ficha=letra", "ficha=video"));
  await expect(open).toHaveCount(1);
  await expect(tabLink("Link")).toHaveAttribute("aria-current", "page");

  // Editing keeps the song open.
  await tabLink("Letra").click();
  const lyrics = sheet.locator('textarea[name="lyrics"]');
  const saveOf = (field: "lyrics" | "chords") =>
    sheet
      .locator("form")
      .filter({ has: page.locator(`textarea[name="${field}"]`) })
      .getByRole("button", { name: "Guardar", exact: true });
  await lyrics.fill("Primera letra ficticia");
  await saveOf("lyrics").click();
  await expect(sheet.locator(".lyrics-text")).toHaveText(
    "Primera letra ficticia",
  );
  // The editor is folded once the song has lyrics.
  await sheet.getByText("Editar letra", { exact: true }).click();
  await lyrics.fill("Segunda letra ficticia");
  await saveOf("lyrics").click();
  await expect(sheet.locator(".lyrics-text")).toHaveText(
    "Segunda letra ficticia",
  );
  await sheet.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(sheet.locator(".lyrics-text")).toHaveText(
    "Primera letra ficticia",
  );
  await expect(open).toHaveCount(1);

  const data = sheet.locator(".song-open > details.song-data");
  await data.locator("summary").click();
  await data.getByLabel("Artista", { exact: true }).fill("Grupo ficticio");
  await data.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(data.getByRole("status")).toHaveText("Catálogo actualizado.");
  await expect(open).toHaveCount(1);
  await expect(sheet.locator(".detail-sheet-title")).toContainText(
    "Grupo ficticio",
  );
  if (!column) {
    await close();
    await expect(sheet).toHaveCount(0);
  }
  await expect(row.locator(".song-summary")).toContainText("Grupo ficticio");

  // Refused chords: the sheet stays with what was typed, and closing asks first.
  if (!column) await summary.click();
  await tabLink("Acordes").click();
  const chords = sheet.locator('textarea[name="chords"]');
  // Another editor saves the link while this accordion still has the old values.
  const spotify = "https://open.spotify.com/track/0000000000000000000000";
  const savedLink = await service
    .from("songs")
    .update({ spotify_url: spotify })
    .eq("org_id", orgId)
    .eq("title", `${prefix} 06`)
    .select("id")
    .single();
  expect(savedLink.error).toBeNull();
  await sheet.getByLabel("BPM (opcional)").fill("92");
  await saveOf("chords").click();
  await expect(sheet.getByText("BPM guardado", { exact: false })).toBeVisible();
  const media = await service
    .from("songs")
    .select("bpm,spotify_url")
    .eq("id", savedLink.data!.id)
    .single();
  expect(media.data).toEqual({ bpm: 92, spotify_url: spotify });

  await chords.fill("[C sin cerrar");
  await sheet.locator('select[name="key"]').selectOption("D");
  await saveOf("chords").click();
  await expect(sheet.getByRole("alert")).toContainText("corchete");
  await expect(chords).toHaveValue("[C sin cerrar");
  if (!column) {
    await close();
    await page.getByRole("button", { name: "Cerrar sin guardar" }).click();
    await expect(sheet).toHaveCount(0);
  }

  // Pagination keeps working: nothing open on a phone, the first one of the
  // page on a computer.
  await page.goto(list + "&page=2");
  await expect(rows).toHaveCount(2);
  if (column) await expect(sheetTitle).toHaveText(`${prefix} 11`);
  else await expect(open).toHaveCount(0);

  info.annotations.push({ type: "scroll", description: "before/after" });
  console.log(`scroll ${info.project.name}`, JSON.stringify(shifts));
});
