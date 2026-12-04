import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  musica = id(200),
  sonido = id(201),
  multimedia = id(202),
  role = id(210),
  pAna = id(400),
  pBeto = id(401),
  pCarla = id(402),
  pDiego = id(403),
  general = id(300),
  genRev = id(310);
// Users: 1 admin, 3 Programa (plan), 4 Responsable Música, 5 colaborador Música,
// 6 Responsable Sonido, 7 Responsable Multimedia, 8 integrante Sonido (roster).
async function as(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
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
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Ensayos','cov-a');
insert into auth.users(id) values ${[1, 3, 4, 5, 6, 7, 8].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6, 7, 8].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${musica}','${org}','Música'),('${sonido}','${org}','Sonido'),('${multimedia}','${org}','Multimedia');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${musica}','Guitarra');
insert into public.people(id,org_id,first_name,last_name) values('${pAna}','${org}','Ana','Ficticia'),('${pBeto}','${org}','Beto','Ficticio'),('${pCarla}','${org}','Carla','Ficticia'),('${pDiego}','${org}','Diego','Ficticio');
update public.profiles set person_id='${pAna}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${pBeto}',org_id='${org}' where user_id='${id(8)}';
update public.profiles set person_id='${pCarla}',org_id='${org}' where user_id='${id(5)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sonido}','${pBeto}');
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(4)}','${musica}','responsible'),('${org}','${id(5)}','${musica}','collaborator'),('${org}','${id(6)}','${sonido}','responsible'),('${org}','${id(7)}','${multimedia}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${org}','${id(3)}','read_agenda',null),('${org}','${id(8)}','read_agenda',null),('${org}','${id(4)}','read_agenda',null),('${org}','${id(5)}','read_agenda',null),('${org}','${id(6)}','read_agenda',null),('${org}','${id(7)}','read_agenda',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${general}','${org}','Domingo',current_date+10,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${genRev}','${org}','${general}',1,'${id(3)}',now()+interval '10 days','Domingo',current_date+10,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(320)}','${org}','${genRev}','Alabanza','activity','public',600,1);
update public.meeting_revisions set published_at=now() where id='${genRev}';
update public.meetings set published_revision_id='${genRev}',status='published' where id='${general}';`);
});
afterAll(async () => await db.close());
const guitar = id(210),
  mixer = id(211);
const range = () => `'${org}',current_date,current_date+30`;
beforeAll(async () => {
  // 3 plans, 4 leads Música, 6 leads Sonido, 7 leads Multimedia (no positions),
  // 8 is a plain member, 5 collaborates in Música. All of them read the agenda.
  await db.exec(`insert into public.roles(id,org_id,team_id,name) values('${mixer}','${org}','${sonido}','Consola');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
('${id(500)}','${org}','${general}','${musica}','${guitar}','required',1),
('${id(501)}','${org}','${general}','${musica}','${guitar}','required',2),
('${id(502)}','${org}','${general}','${sonido}','${mixer}','critical',1);
insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values('${org}','${general}','${id(500)}','${pAna}','confirmed'),('${org}','${general}','${id(502)}','${pBeto}','pending');`);
});
type Counts = { total: number; confirmed: number; criticalMissing: boolean };
const counts = async (n: number) => {
  const r = await as(n, `select public.calendar_overview(${range()}) v`);
  const view = (r.rows[0] as { v: { meetings: (Counts & { id: string })[] } })
    .v;
  const m = view.meetings.find((row) => row.id === general)!;
  return [m.total, m.confirmed, m.criticalMissing];
};
const matrixTeams = async (n: number) => {
  const r = await as(n, `select public.coverage_matrix(${range()}) v`);
  return (r.rows[0] as { v: { teamId: string }[] }).v
    .map((row) => row.teamId)
    .sort();
};
const scope = async (n: number) =>
  (await as(n, `select public.coverage_scope('${org}') v`)).rows[0] as {
    v: string;
  };

it("Admin y Coordinación ven la cobertura de toda la reunión", async () => {
  for (const n of [1, 3]) {
    expect(await counts(n)).toEqual([3, 1, true]);
    expect(await matrixTeams(n)).toEqual([musica, musica, sonido]);
    expect((await scope(n)).v).toBe("all");
  }
});
it("el Responsable ve solo la de su equipo", async () => {
  expect(await counts(4)).toEqual([2, 1, false]);
  expect(await matrixTeams(4)).toEqual([musica, musica]);
  expect(await counts(6)).toEqual([1, 0, true]);
  expect(await matrixTeams(6)).toEqual([sonido]);
  expect(await counts(7)).toEqual([0, 0, false]);
  expect((await scope(4)).v).toBe("team");
});
it("Integrante y Colaborador no reciben ningún número", async () => {
  // 8 serves in the meeting, so the month still lists it, without figures.
  expect(await counts(8)).toEqual([0, 0, false]);
  for (const n of [5, 8]) {
    await expect(matrixTeams(n)).rejects.toThrow(/Forbidden/);
    expect((await scope(n)).v).toBe("none");
  }
});
it("«upcoming» lleva el mismo filtro y anon no lee nada", async () => {
  const r = await as(8, `select public.calendar_overview(${range()}) v`);
  const upcoming = (r.rows[0] as { v: { upcoming: Counts[] } }).v.upcoming;
  expect(upcoming.every((m) => m.total === 0)).toBe(true);
  await expect(
    as(null, `select public.calendar_overview(${range()})`),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(null, `select public.coverage_scope('${org}')`),
  ).rejects.toThrow(/permission denied/);
});
