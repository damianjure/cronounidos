import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";

// Escáner axe (WCAG 2.1 AA) sobre las pantallas nuevas de V2, en claro y
// oscuro. Cada hallazgo se valida a mano antes de corregirlo (cierre V2).
function sql(query: string) {
  const db = process.env.E2E_DB_URL!;
  if (!/^postgresql?:\/\/[^@]+@127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(db))
    throw Error("Solo fixtures locales");
  return execFileSync(
    "psql",
    [db, "-X", "-v", "ON_ERROR_STOP=1", "-Atc", query],
    { encoding: "utf8" },
  ).trim();
}
async function login(page: Page) {
  await page.goto("/ingresar");
  await page
    .getByRole("textbox", { name: "Correo electrónico" })
    .fill("e2e-admin@cronounidos.invalid");
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}

test("axe: pantallas nuevas de V2 sin violaciones, en claro y oscuro", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  const orgId = sql(
    "select id from public.organizations where slug='crono-e2e'",
  );
  const admin = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  expect(
    (
      await admin.auth.signInWithPassword({
        email: "e2e-admin@cronounidos.invalid",
        password: process.env.E2E_TEST_PASSWORD!,
      })
    ).error,
  ).toBeNull();
  const metadata = {
    title: `Axe ${info.project.name}`,
    date: "2031-03-02",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const created = await admin.rpc("create_editor_meeting", {
    p_org: orgId,
    p_metadata: metadata,
    p_template: null,
  });
  expect(created.error).toBeNull();
  const meeting = snapshotSchema.parse(created.data);
  expect(
    (
      await admin.rpc("publish_editor_snapshot", {
        p_meeting: meeting.meetingId,
        p_expected_version: meeting.version,
        p_metadata: metadata,
        p_blocks: [{ ...emptyBlock("Bienvenida"), durationSeconds: 600 }],
      })
    ).error,
  ).toBeNull();
  await login(page);
  const id = meeting.meetingId;
  const routes = [
    "/inicio",
    "/mi-area",
    "/mi-area/equipo",
    "/notas",
    "/ensayos",
    "/ensayos/nuevo",
    "/disponibilidad",
    "/disponibilidad/equipo",
    "/cronograma",
    `/cronograma/${id}/ver`,
    `/cronograma/${id}/resumen`,
    "/administracion/personas",
    "/calendario",
    "/cobertura",
    "/unirse",
  ];
  const found: string[] = [];
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      // Una pantalla en error también puede pasar axe: se descarta aparte.
      await expect(
        page.getByRole("heading", { name: "No pudimos cargar esta página" }),
      ).toHaveCount(0);
      const heading = page.getByRole("heading").first();
      await heading.waitFor({ state: "attached" }).catch(() => undefined);
      // Todas las reglas por defecto (incluye wcag21a), como el resto de la suite.
      const axe = await new AxeBuilder({ page }).analyze();
      for (const v of axe.violations)
        found.push(
          `${scheme} ${route} ${v.id} (${v.impact}): ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(" "))
            .join(" | ")}`,
        );
    }
  }
  expect(found).toEqual([]);
});
