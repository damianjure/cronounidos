import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  published = id(300),
  pubRev = id(310),
  draft = id(301),
  draftRev = id(311);
// Users: 1 Pastor (read_agenda + pastor_access), 2 Integrante outside the
// meeting (read_agenda), 3 Coordinación (plan).
async function as(n: number, sql: string) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Iglesia','cal-pastor');
insert into auth.users(id) values ${[1, 2, 3].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 2, 3].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.pastor_access(org_id,user_id,granted_by) values('${org}','${id(1)}','${id(3)}');
insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(1)}','read_agenda'),('${org}','${id(2)}','read_agenda'),('${org}','${id(3)}','plan'),('${org}','${id(3)}','read_agenda');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${published}','${org}','Domingo',current_date+10,'10:00'),('${draft}','${org}','Borrador',current_date+11,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${pubRev}','${org}','${published}',1,'${id(3)}',now()+interval '10 days','Domingo',current_date+10,'10:00'),('${draftRev}','${org}','${draft}',1,'${id(3)}',now()+interval '11 days','Borrador',current_date+11,'10:00');
update public.meeting_revisions set published_at=now() where id='${pubRev}';
update public.meetings set published_revision_id='${pubRev}',status='published' where id='${published}';
update public.meetings set draft_revision_id='${draftRev}' where id='${draft}';`);
});
afterAll(async () => await db.close());
const titles = async (n: number) => {
  const r = await as(
    n,
    `select public.calendar_overview('${org}',current_date,current_date+30) v`,
  );
  return (
    r.rows[0] as { v: { meetings: { title: string; draft: boolean }[] } }
  ).v.meetings.map((m) => m.title);
};

it("el Pastor ve las reuniones publicadas, con cobertura en cero", async () => {
  expect(await titles(1)).toEqual(["Domingo"]);
  const r = await as(
    1,
    `select public.calendar_overview('${org}',current_date,current_date+30) v`,
  );
  const m = (
    r.rows[0] as { v: { meetings: { total: number; confirmed: number }[] } }
  ).v.meetings[0];
  expect([m.total, m.confirmed]).toEqual([0, 0]);
});
it("el Pastor no ve borradores", async () => {
  expect(await titles(1)).not.toContain("Borrador");
});
it("el Integrante fuera de la reunión sigue sin verla", async () => {
  expect(await titles(2)).toEqual([]);
});
it("Coordinación sigue viendo publicadas y borradores", async () => {
  expect((await titles(3)).sort()).toEqual(["Borrador", "Domingo"]);
});

it("el Pastor no ve el ensayo publicado de un equipo al que no pertenece", async () => {
  const team = id(400),
    rehearsal = id(320),
    rehearsalRev = id(321);
  await db.exec(`insert into public.teams(id,org_id,name) values('${team}','${org}','Equipo ficticio');
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values('${rehearsal}','${org}','Ensayo del equipo',current_date+12,'19:00','${team}');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rehearsalRev}','${org}','${rehearsal}',1,'${id(3)}',now()+interval '12 days','Ensayo del equipo',current_date+12,'19:00');
update public.meeting_revisions set published_at=now() where id='${rehearsalRev}';
update public.meetings set published_revision_id='${rehearsalRev}',status='published' where id='${rehearsal}';`);
  expect(await titles(1)).toEqual(["Domingo"]);
  expect(await titles(2)).toEqual([]);
});
