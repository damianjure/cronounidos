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
const uuid = (text: string) => text.match(/[0-9a-f-]{36}/g)!;

test("cronograma: General / Mi equipo / Mi programa pliega lo ajeno sin perder el orden", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const orgId = sql(
    "select id from public.organizations where slug='crono-e2e'",
  );
  const suffix = `${info.project.name}-${Date.now()}`;
  const email = `e2e-member-mio-${suffix}@cronounidos.invalid`;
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
  const [personId, myTeam, otherTeam] = uuid(
    sql(`insert into public.memberships(org_id,user_id,status) values('${orgId}','${userId}','approved');
update public.profiles set approved_at=now() where user_id='${userId}';
insert into public.permission_grants(org_id,subject_user_id,permission) values('${orgId}','${userId}','read_agenda');
with p as (insert into public.people(org_id,first_name,last_name) values('${orgId}','Mía','Ficticia ${suffix}') returning id),
t as (insert into public.teams(org_id,name) values('${orgId}','Mi equipo ${suffix}') returning id),
o as (insert into public.teams(org_id,name) values('${orgId}','Equipo ajeno ${suffix}') returning id),
m as (insert into public.team_memberships(org_id,team_id,person_id) select '${orgId}',t.id,p.id from t,p returning person_id)
select p.id||','||t.id||','||o.id from p,t,o,m;`),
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
    title: `Mio ${suffix}`,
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
  const blocks = [
    {
      ...emptyBlock("Actividad mía"),
      responsibles: [
        { assignmentId: null, personId, teamId: myTeam, roleId: null },
      ],
    },
    { ...emptyBlock("Actividad ajena"), teamId: otherTeam },
    { ...emptyBlock("Actividad de mi equipo"), teamId: myTeam },
    emptyBlock("Actividad sin equipo"),
  ];
  expect(
    (
      await admin.rpc("publish_editor_snapshot", {
        p_meeting: meeting.meetingId,
        p_expected_version: meeting.version,
        p_metadata: metadata,
        p_blocks: blocks,
      })
    ).error,
  ).toBeNull();

  await login(page, email);
  await page.goto(`/cronograma/${meeting.meetingId}/ver`);
  const list = page.getByRole("list", { name: "Actividades del cronograma" });
  const rows = list.getByRole("listitem");
  await expect(rows).toHaveCount(4);
  const group = page.getByRole("group", { name: "Ver actividades" });
  await expect(
    group.getByRole("radio", { name: /^General \(4\)/ }),
  ).toBeChecked();
  // Tags are written words, not only colour, and «Participás» wins over the team.
  await expect(rows.nth(0)).toContainText("Participás");
  await expect(rows.nth(2)).toContainText("Mi equipo");
  await expect(rows.nth(1)).not.toContainText("Participás");
  await expect(rows.nth(1)).not.toContainText("Mi equipo");

  await group.getByRole("radio", { name: /^Mi programa \(1\)/ }).check();
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText("Actividad mía");
  await expect(rows.nth(1)).toContainText("no participás");
  await expect(page.locator("p.notice[role=status]")).toContainText(
    "Filtro activo: Mi programa",
  );
  await expect(page.locator("p.notice[role=status]")).toContainText(
    "3 actividades quedan plegadas",
  );

  await group.getByRole("radio", { name: /^Mi equipo \(2\)/ }).check();
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("Actividad mía");
  await expect(rows.nth(1)).toContainText("fuera de tu equipo");
  await expect(rows.nth(2)).toContainText("Actividad de mi equipo");
  await expect(page.locator("p.notice[role=status]")).toContainText(
    "2 actividades quedan plegadas",
  );

  await page.getByRole("button", { name: "Volver a General" }).click();
  await expect(rows).toHaveCount(4);
  await expect(page.locator("p.notice[role=status]")).toHaveCount(0);
  // The choice never reaches the URL.
  expect(page.url()).not.toMatch(/mio|equipo|scope/i);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
});
