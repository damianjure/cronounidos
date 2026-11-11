import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  team = id(200),
  otherTeam = id(201),
  role = id(210),
  ana = id(400),
  beto = id(401),
  sinCuenta = id(402),
  meeting = id(300),
  meeting2 = id(301),
  rev = id(310),
  rev2 = id(311),
  position = id(330),
  position2 = id(331),
  position3 = id(332);
// Users: 1 admin, 3 planner, 4 Ana (team), 5 leader of team, 6 Beto (other team), 7 other org.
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
const add = (person: string, from: string, to: string, note = "Viaje") =>
  `select public.add_unavailability('${person}',${from},${to},'${note}') id`;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Disponibilidad','disp-a'),('${otherOrg}','Otra','disp-b');
insert into auth.users(id) values ${[1, 3, 4, 5, 6, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(7)}','approved');
insert into public.teams(id,org_id,name) values('${team}','${org}','Media'),('${otherTeam}','${org}','Alabanza');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Cámaras');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${sinCuenta}','${org}','Sin','Cuenta');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${ana}'),('${org}','${team}','${sinCuenta}'),('${org}','${otherTeam}','${beto}');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${org}','${id(5)}','assign','${team}'),('${otherOrg}','${id(7)}','administer',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo',current_date+10,'10:00'),('${meeting2}','${org}','Martes',current_date+12,'20:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(3)}',now()+interval '10 days','Domingo',current_date+10,'10:00'),('${rev2}','${org}','${meeting2}',1,'${id(3)}',now()+interval '12 days','Martes',current_date+12,'20:00');
update public.meetings set draft_revision_id='${rev}' where id='${meeting}';update public.meetings set draft_revision_id='${rev2}' where id='${meeting2}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${meeting}','${team}','${role}','critical',1),('${position2}','${org}','${meeting2}','${team}','${role}','critical',1),('${position3}','${org}','${meeting2}','${team}','${role}','required',2);`);
});
afterAll(async () => await db.close());
const task = (n: number) => id(500 + n);
beforeAll(async () => {
  await db.exec(`update public.meeting_revisions set published_at=now() where id='${rev}';update public.meetings set published_revision_id='${rev}',draft_revision_id=null,status='published' where id='${meeting}';
insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required) values
('${task(1)}','${org}','${meeting}','${team}','Revisar micrófonos',true),
('${task(2)}','${org}','${meeting}','${team}','Probar transmisión',false),
('${task(3)}','${org}','${meeting}','${otherTeam}','Ajena',true);
insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required,status,proposed_by) values('${task(4)}','${org}','${meeting}','${team}','Propuesta',true,'proposed','${id(3)}');`);
});
const mine = (n: number, m = meeting) =>
  as(
    n,
    `select task_id,title,responsible_name,mine,claimable from public.meeting_tasks_for_me('${m}') order by title`,
  );
it("un integrante ve las tareas activas de su equipo, no las de otros ni las propuestas", async () => {
  const rows = (await mine(4)).rows as { title: string; claimable: boolean }[];
  expect(rows.map((r) => r.title)).toEqual([
    "Probar transmisión",
    "Revisar micrófonos",
  ]);
  expect(rows.every((r) => r.claimable)).toBe(true);
  expect(
    (await mine(6)).rows.map((r) => (r as { title: string }).title),
  ).toEqual(["Ajena"]);
  expect((await mine(7)).rows).toEqual([]);
  await expect(mine(null as unknown as number)).rejects.toThrow(
    /permission denied/,
  );
});
it("la primera persona que toma la tarea gana; la otra la ve tomada", async () => {
  await as(4, `select public.claim_area_task('${task(1)}')`);
  await expect(
    as(5, `select public.claim_area_task('${task(1)}')`),
  ).rejects.toThrow(/Forbidden/);
  // Beto (otro equipo) no puede tomar tareas de Media.
  await expect(
    as(6, `select public.claim_area_task('${task(1)}')`),
  ).rejects.toThrow(/Forbidden/);
  await db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${beto}')`,
  );
  await expect(
    as(6, `select public.claim_area_task('${task(1)}')`),
  ).rejects.toThrow(/Already taken/);
  const seen = (await mine(6)).rows as {
    title: string;
    responsible_name: string | null;
    mine: boolean;
    claimable: boolean;
  }[];
  const t1 = seen.find((r) => r.title === "Revisar micrófonos")!;
  expect(t1.responsible_name).toBe("Ana Ficticia");
  expect(t1.mine).toBe(false);
  expect(t1.claimable).toBe(false);
  expect(
    ((await mine(4)).rows as { title: string; mine: boolean }[]).find(
      (r) => r.title === "Revisar micrófonos",
    )?.mine,
  ).toBe(true);
});
it("quien la tomó puede terminarla y dejarla; solo ella", async () => {
  await expect(
    as(6, `select public.release_area_task('${task(1)}')`),
  ).rejects.toThrow(/Forbidden/);
  await as(4, `select public.set_area_task_done('${task(1)}',true)`);
  await as(4, `select public.release_area_task('${task(1)}')`);
  const t = (
    await db.query(
      `select count(*)::int n from public.area_task_assignees where task_id='${task(1)}'`,
    )
  ).rows;
  expect(t).toEqual([{ n: 0 }]);
  // Dejada, vuelve a estar disponible para otra persona.
  await as(6, `select public.claim_area_task('${task(1)}')`);
});
it("una tarea asignada por el Responsable no se puede dejar desde acá", async () => {
  await db.exec(
    `insert into public.area_task_assignees(task_id,org_id,person_id,is_responsible) values('${task(2)}','${org}','${ana}',true)`,
  );
  await expect(
    as(4, `select public.release_area_task('${task(2)}')`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(5, `select public.claim_area_task('${task(2)}')`),
  ).rejects.toThrow(/Forbidden|Already taken/);
});
it("no se toman tareas propuestas ni de reuniones sin publicar; anon no entra", async () => {
  await expect(
    as(4, `select public.claim_area_task('${task(4)}')`),
  ).rejects.toThrow(/Forbidden/);
  await db.exec(
    `update public.meetings set status='draft' where id='${meeting}'`,
  );
  expect((await mine(4)).rows).toEqual([]);
  await expect(
    as(4, `select public.claim_area_task('${task(1)}')`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(null, `select public.claim_area_task('${task(1)}')`),
  ).rejects.toThrow(/permission denied/);
});

it("en una reunión terminada se leen las tareas pero no se pueden tomar", async () => {
  await db
    .exec(`update public.meetings set status='published' where id='${meeting}'`)
    .catch(() => {});
  await db.exec(
    `update public.meetings set status='finished' where id='${meeting}'`,
  );
  const rows = (await mine(4)).rows as { claimable: boolean }[];
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((r) => !r.claimable)).toBe(true);
  await expect(
    as(4, `select public.claim_area_task('${task(2)}')`),
  ).rejects.toThrow(/Meeting closed/);
});
it("sin responsable, el nombre es null y no un espacio", async () => {
  await db.exec(
    `update public.meetings set status='published' where id='${meeting}';insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required) values('${task(9)}','${org}','${meeting}','${team}','Sin encargado',true)`,
  );
  const rows = (await mine(4)).rows as { responsible_name: string | null }[];
  expect(rows.some((r) => r.responsible_name === null)).toBe(true);
  expect(rows.every((r) => r.responsible_name !== " ")).toBe(true);
});
