import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";
async function login(page: Page, email: string) {
  await page.goto("/ingresar");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByRole("button", { name: "Continuar con mi correo" }).click();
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
test("avisos: campana, confirmar desde el aviso, cancelación y marcar leídos", async ({
  page,
}, info) => {
  test.setTimeout(90000);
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
  const orgId = sql(
    "select id from public.organizations where slug='crono-e2e'",
  );
  const suffix = `${info.project.name}-${Date.now()}`;
  const email = `e2e-member-avisos-${suffix}@cronounidos.invalid`;
  const service = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  const member = await service.auth.admin.createUser({
    email,
    password: process.env.E2E_TEST_PASSWORD!,
    email_confirm: true,
  });
  expect(member.error).toBeNull();
  const userId = member.data.user!.id;
  const ids = sql(
    `insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${userId}';
with p as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Avisos','Ficticio ${suffix}') returning id),
t as (insert into public.teams(org_id,name) values('${orgId}','Equipo avisos ${suffix}') returning id),
r as (insert into public.roles(org_id,team_id,name) select '${orgId}',t.id,'Operador avisos ${suffix}' from t returning id,team_id)
select p.id||','||r.id||','||r.team_id from p,r;`,
  )
    .split("\n")
    .pop()!
    .split(",");
  const [personId, roleId, teamId] = ids;
  sql(
    `update public.profiles set person_id='${personId}',org_id='${orgId}' where user_id='${userId}';`,
  );
  const metadata = {
    title: `Avisos ${suffix}`,
    date: "2029-12-02",
    startLocalTime: "19:30",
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
        p_blocks: [emptyBlock("Actividad avisos")],
      })
    ).error,
  ).toBeNull();
  // A position assignment on a published meeting is live immediately.
  const assignmentId = sql(
    `with pos as (insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority) values('${orgId}','${meeting.meetingId}','${teamId}','${roleId}','critical') returning id)
insert into public.assignments(org_id,meeting_id,position_id,person_id) select '${orgId}','${meeting.meetingId}',pos.id,'${personId}' from pos returning id;`,
  ).match(/[0-9a-f-]{36}/)![0];

  await login(page, email);
  const bell = page.getByRole("link", { name: "Notificaciones: 1 sin leer" });
  await expect(bell).toBeVisible();
  await bell.click();
  await expect(page).toHaveURL(/\/avisos$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Notificaciones" }),
  ).toBeVisible();
  const item = page.getByRole("listitem", {
    name: `Sin leer: Te asignaron como Operador avisos ${suffix}`,
  });
  await expect(item).toContainText(
    `Avisos ${suffix} · 2 de diciembre de 2029 · 19:30`,
  );
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await expect(
    item.getByRole("button", { name: "Confirmar", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Marcar todo como leído", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Notificaciones", exact: true }),
  ).toBeVisible();
  expect(
    sql(`select status from public.assignments where id='${assignmentId}'`),
  ).toBe("pending");
  await page
    .getByRole("link", { name: "Responder en Avisos", exact: true })
    .click();
  const response = page.locator(`[id="respuesta-${meeting.meetingId}"]`);
  await expect(response).toBeVisible();
  await response
    .getByRole("button", { name: "Confirmar", exact: true })
    .click();
  await page.getByRole("button", { name: "Sí, confirmo", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Respuesta guardada.");
  expect(
    sql(`select status from public.assignments where id='${assignmentId}'`),
  ).toBe("confirmed");
  await page.getByRole("link", { name: "Notificaciones", exact: true }).click();
  const answered = page.getByRole("listitem", {
    name: `Te asignaron como Operador avisos ${suffix}`,
  });
  await expect(answered).toContainText("Tu respuesta: Confirmado");
  await expect(answered.getByRole("button", { name: "Confirmar" })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("link", { name: "Notificaciones", exact: true }),
  ).toBeVisible();

  sql(
    `update public.meetings set status='cancelled' where id='${meeting.meetingId}';`,
  );
  await page.reload();
  // La cancelación es un aviso informativo: la fila entera es el enlace y su
  // nombre accesible suma el detalle del aviso.
  await expect(
    page.getByRole("link", {
      name: new RegExp(`^Sin leer: Se canceló Avisos ${suffix}`),
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Notificaciones: 1 sin leer" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Marcar todo como leído", exact: true })
    .click();
  await expect(
    page.getByRole("link", {
      name: new RegExp(`^Se canceló Avisos ${suffix}`),
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Notificaciones", exact: true }),
  ).toBeVisible();
});
