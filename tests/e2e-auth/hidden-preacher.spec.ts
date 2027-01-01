import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";
import { meetingCleanupSql } from "./cleanup";

// Predicador oculto (V2 etapa 9): con un nombre testigo, ninguna salida lo
// muestra a una cuenta sin permiso (pantalla, PDF, enlace para compartir,
// copia offline); quien sí lo puede ver (Pastor) sí lo ve.
const WITNESS = "Testigo Predicador Zeta";
async function login(page: Page, email: string) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page
    .getByRole("textbox", { name: "Contraseña" })
    .fill(process.env.E2E_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
}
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
// The phone opens the activity and then its item; the computer shows the chosen
// activity beside the list, with what the item says already in sight.
async function openMessage(page: Page, title: string) {
  await page
    .getByRole("list", { name: "Actividades del programa" })
    .getByRole("button", { name: /Mensaje/ })
    .click();
  const item = page.getByRole("button", { name: title });
  const open = page
    .getByRole("region", { name: "Actividad elegida" })
    .getByText(title);
  await expect(item.or(open).first()).toBeVisible();
  if (await item.count()) await item.click();
}
const today = () =>
  new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

test("predicador oculto: el nombre testigo no sale para una cuenta sin permiso y sí para el Pastor", async ({
  browser,
}, info) => {
  test.setTimeout(120000);
  // El PDF se escribe fuera del repo y se borra siempre, falle o no el caso.
  const dir = mkdtempSync(join(tmpdir(), "pred-"));
  // La reunión nace publicada con la fecha de hoy y no se reutiliza después:
  // se borra en el `finally` de abajo (ver el comentario de ese bloque).
  let meetingId: string | null = null;
  try {
    const orgId = sql(
      "select id from public.organizations where slug='crono-e2e'",
    );
    const suffix = `${info.project.name}-${Date.now()}`;
    const service = createClient(
      process.env.E2E_SUPABASE_URL!,
      process.env.E2E_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    const mk = async (tag: string) => {
      const email = `e2e-${tag}-${suffix}@cronounidos.invalid`;
      const r = await service.auth.admin.createUser({
        email,
        password: process.env.E2E_TEST_PASSWORD!,
        email_confirm: true,
      });
      expect(r.error).toBeNull();
      const id = r.data.user!.id;
      sql(`insert into public.memberships(org_id,user_id,status) values('${orgId}','${id}','approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${id}';
insert into public.permission_grants(org_id,subject_user_id,permission) values('${orgId}','${id}','read_agenda');`);
      return { email, id };
    };
    const planner = await mk("pred-plan"); // lee contenido, planifica y comparte, pero no ve el oculto
    const pastor = await mk("pred-pastor");
    sql(
      `insert into public.pastor_access(org_id,user_id) values('${orgId}','${pastor.id}');
insert into public.permission_grants(org_id,subject_user_id,permission) values('${orgId}','${planner.id}','plan'),('${orgId}','${planner.id}','edit_schedule'),('${orgId}','${planner.id}','read_people'),('${orgId}','${planner.id}','read_content');`,
    );
    const personId = sql(
      `insert into public.people(org_id,first_name,last_name) values('${orgId}','${WITNESS}','Ficticio') returning id`,
    ).split("\n")[0];
    const messageId = sql(
      `insert into public.messages(org_id,title) values('${orgId}','Mensaje ${suffix}') returning id`,
    ).split("\n")[0];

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
    const hide = await admin.rpc("set_message_preacher", {
      p_message: messageId,
      p_person: personId,
      p_hidden: true,
    });
    expect(hide.error).toBeNull();
    const metadata = {
      title: `Predicador ${suffix}`,
      date: today(),
      startLocalTime: "23:30",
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
    meetingId = meeting.meetingId;
    expect(
      (
        await admin.rpc("publish_editor_snapshot", {
          p_meeting: meeting.meetingId,
          p_expected_version: meeting.version,
          p_metadata: metadata,
          p_blocks: [
            {
              ...emptyBlock("Mensaje"),
              messageIds: [messageId],
              durationSeconds: 1800,
            },
          ],
        })
      ).error,
    ).toBeNull();

    // 1) Cuenta sin permiso: ninguna salida contiene el testigo.
    const ctx = await browser.newContext(info.project.use);
    const page = await ctx.newPage();
    await login(page, planner.email);
    await page.goto(`/cronograma/${meeting.meetingId}/ver`);
    await openMessage(page, `Mensaje ${suffix}`);
    await expect(page.getByText("Predicador", { exact: true })).toBeVisible();
    expect(await page.content()).not.toContain(WITNESS);
    expect(await page.content()).not.toContain("Ficticio");

    await page.goto(`/cronograma/${meeting.meetingId}/compartir`);
    expect(await page.content()).not.toContain(WITNESS);
    for (const kind of ["Público", "Equipo", "Para equipos"]) {
      const radio = page.getByRole("radio", { name: new RegExp(kind) }).first();
      if (await radio.count()) await radio.check();
    }
    await page.getByRole("button", { name: "Ver vista previa" }).click();
    await expect(page.getByLabel("Vista previa del PDF")).toBeVisible();
    expect(await page.content()).not.toContain(WITNESS);
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: /Descargar/ }).click();
    const file = join(dir, "programa.pdf");
    await (await downloading).saveAs(file);
    const text = execFileSync("pdftotext", [file, "-"], { encoding: "utf8" });
    expect(text.length).toBeGreaterThan(20);
    expect(text).not.toContain("Testigo");
    expect(text).not.toContain("Zeta");

    // Mensaje de WhatsApp: se captura la dirección que abriría, sin salir de la
    // app, y se mira también la página pública a la que lleva.
    await page.evaluate(() => {
      window.open = (url) => {
        document.body.dataset.opened = String(url);
        return null;
      };
    });
    await page.getByRole("button", { name: "Compartir por WhatsApp" }).click();
    const sent = decodeURIComponent(
      (await page.locator("body").getAttribute("data-opened")) ?? "",
    );
    expect(sent).toContain("https://wa.me/");
    expect(sent).toContain(metadata.title);
    expect(sent).not.toContain(WITNESS);
    const shared = await page.request.get(`/reuniones/${meeting.meetingId}`);
    expect(shared.status()).toBe(200);
    expect(await shared.text()).not.toContain(WITNESS);

    // Copia offline y respuesta del servidor.
    const snapshot = await page.request.get("/api/offline/snapshot");
    expect(snapshot.status()).toBe(200);
    const body = await snapshot.text();
    expect(body).toContain(meeting.meetingId);
    expect(body).not.toContain(WITNESS);
    expect(body).not.toContain("Zeta");
    await ctx.close();

    // 2) Pastor sin otras facultades: control positivo, ve «Predicador: nombre»
    // (D1 del cierre: el Pastor lee los mensajes de la agenda).
    const ctx2 = await browser.newContext(info.project.use);
    const page2 = await ctx2.newPage();
    await login(page2, pastor.email);
    await page2.goto(`/cronograma/${meeting.meetingId}/ver`);
    await openMessage(page2, `Mensaje ${suffix}`);
    await expect(
      page2.getByText(`Predicador: ${WITNESS}`).last(),
    ).toBeVisible();
    await ctx2.close();
  } finally {
    // Una reunión publicada con la fecha de hoy convierte «En vivo» en el
    // tercer ítem del menú del celular para cualquier rol (src/lib/nav.ts:200
    // vía `live` de src/lib/nav-context.ts): dejarla viva rompía los recorridos
    // por rol que corren después en la suite. Se borra solo esta reunión, por
    // id; las cuentas desechables y sus filas siguen siendo del teardown.
    if (meetingId) sql(meetingCleanupSql(meetingId));
    rmSync(dir, { recursive: true, force: true });
  }
});
