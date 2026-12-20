import { test, expect, type Page } from "../helpers/local-browser";
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { emptyBlock, snapshotSchema } from "../../src/lib/editor/model";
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
const uuid = (text: string) => text.match(/[0-9a-f-]{36}/g)!;
// Members cannot propose a replacement in this version (memberSwapProposals).
test.skip("intercambio: la persona propone un compañero y planificación aprueba desde el aviso", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(120000);
  const orgId = sql(
    "select id from public.organizations where slug='crono-e2e'",
  );
  const suffix = `${info.project.name}-${Date.now()}`;
  const email = `e2e-member-swap-${suffix}@cronounidos.invalid`;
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
  const [personId, mateId, teamId, roleId] = uuid(
    sql(`insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set approved_at=now(),profile_completed_at=now() where user_id='${userId}';
with p as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Pide','Cambio ${suffix}') returning id),
q as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Cubre','Turno ${suffix}') returning id),
t as (insert into public.teams(org_id,name) values('${orgId}','Equipo swap ${suffix}') returning id),
r as (insert into public.roles(org_id,team_id,name) select '${orgId}',t.id,'Rol swap ${suffix}' from t returning id),
m as (insert into public.team_memberships(org_id,team_id,person_id) select '${orgId}',t.id,x.id from t,(select id from p union all select id from q) x returning person_id)
select p.id||','||q.id||','||t.id||','||r.id from p,q,t,r limit 1;`),
  );
  sql(
    `update public.profiles set person_id='${personId}',org_id='${orgId}' where user_id='${userId}';`,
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
    title: `Cambio ${suffix}`,
    date: "2029-12-23",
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
        p_blocks: [emptyBlock("Actividad cambio")],
      })
    ).error,
  ).toBeNull();
  sql(`with pos as (insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority) values('${orgId}','${meeting.meetingId}','${teamId}','${roleId}','critical') returning id)
insert into public.assignments(org_id,meeting_id,position_id,person_id) select '${orgId}','${meeting.meetingId}',pos.id,'${personId}' from pos;`);

  await login(page, email);
  await page.goto("/bandeja?tab=responder");
  const notice = page.getByRole("listitem", {
    name: `Sin leer: Te asignaron como Rol swap ${suffix}`,
  });
  await notice.locator("summary", { hasText: "Proponer reemplazo" }).click();
  await notice
    .getByRole("combobox", { name: "Persona del equipo" })
    .selectOption({ label: `Cubre Turno ${suffix}` });
  // The notice also has the «No puedo» reason field; scope to the swap form.
  await notice
    .locator("details")
    .getByLabel("Motivo (opcional)")
    .fill("Viajo ese fin de semana");
  await notice.getByRole("button", { name: "Enviar pedido de cambio" }).click();
  await expect(page.locator("p.notice[role=status]")).toContainText(
    "Pedido enviado",
  );
  await expect(
    page.getByText("Pediste un cambio. Te avisamos cuando lo resuelvan."),
  ).toBeVisible();

  const planning = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: page.viewportSize()!,
  });
  try {
    const p = await planning.newPage();
    await login(p, "e2e-admin@cronounidos.invalid");
    await p.goto("/bandeja?tab=responder");
    // The swap is a card of «Responder» (a region named by its title).
    const request = p.getByRole("region", {
      name: `Pide Cambio ${suffix} pidió un cambio con Cubre Turno ${suffix}`,
    });
    await request
      .getByRole("button", { name: "Aprobar cambio", exact: true })
      .click();
    await expect(p.locator("p.notice[role=status]")).toContainText(
      "Cambio aprobado",
    );
  } finally {
    await planning.close();
  }
  expect(
    sql(
      `select person_id from public.assignments where meeting_id='${meeting.meetingId}' and replaced_by_id is null`,
    ),
  ).toBe(mateId);
  await page.reload();
  // Un solo aviso: la aprobación, sin el de «ya no tenés la asignación».
  await expect(
    page.getByText("Coordinación aprobó tu pedido de cambio"),
  ).toBeVisible();
  await expect(
    page.getByText(`Ya no tenés la asignación de Rol swap ${suffix}`),
  ).toHaveCount(0);
});
