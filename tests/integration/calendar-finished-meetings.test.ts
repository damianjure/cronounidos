import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// The month keeps the meetings that already finished (owner, 26/12/2026) for
// the same people who saw them before they finished. Fictitious data only.
let db: PGlite;
const id = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100);
// 1 Pastor, 2 Integrante outside, 3 Coordinación, 4 Integrante who served,
// 5 Responsable of a team, 6 Coordinación of another church, 7 not approved yet.
const users = [1, 2, 3, 4, 5, 6, 7];
type Row = {
  title: string;
  finished: boolean;
  total: number;
  served: { role: string | null; team: string | null } | null;
};
async function overview(user: number, from = -30, to = 5) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id(user)}',false)`,
  );
  try {
    const r = await db.query<{ v: { meetings: Row[]; upcoming: Row[] } }>(
      `select public.calendar_overview('${org}',current_date+(${from}),current_date+(${to})) v`,
    );
    return r.rows[0].v;
  } finally {
    await db.exec("reset role");
  }
}
const titles = (rows: Row[]) => rows.map((row) => row.title).sort();
async function meeting(n: number, title: string, days: number, status: string) {
  await db.exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(n)}','${org}','${title}',current_date+(${days}),'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values('${id(n + 1)}','${org}','${id(n)}',1,'${id(3)}',now()+make_interval(days=>${days}),'${title}',current_date+(${days}),'10:00',now());
update public.meetings set published_revision_id='${id(n + 1)}',status='published' where id='${id(n)}';`);
  if (status !== "published")
    await db.exec(
      `update public.meetings set status='${status}' where id='${id(n)}'`,
    );
}
beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Iglesia','cal-fin'),('${id(101)}','Otra','cal-otra');
insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${n === 6 ? id(101) : org}','${id(n)}','${n === 7 ? "pending" : "approved"}')`).join(",")};
insert into public.pastor_access(org_id,user_id,granted_by) values('${org}','${id(1)}','${id(3)}');
insert into public.permission_grants(org_id,subject_user_id,permission) values ${[1, 2, 3, 4, 5].map((n) => `('${org}','${id(n)}','read_agenda')`).join(",")},('${org}','${id(3)}','plan'),('${id(101)}','${id(6)}','plan');
insert into public.people(id,org_id,first_name,last_name) values('${id(24)}','${org}','Persona','Ficticia');
update public.profiles set org_id='${org}',person_id='${id(24)}' where user_id='${id(4)}';
insert into public.teams(id,org_id,name) values('${id(400)}','${org}','Equipo ficticio');
insert into public.roles(id,org_id,team_id,name) values('${id(401)}','${org}','${id(400)}','Rol ficticio');
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(5)}','${id(400)}','responsible') on conflict do nothing;`);
  await meeting(300, "Terminada", -7, "published");
  await db.exec(`insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(302)}','${org}','${id(300)}','${id(400)}','${id(401)}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${id(303)}','${org}','${id(300)}','${id(302)}','${id(24)}','${id(400)}','${id(401)}','confirmed');
update public.meetings set status='finished' where id='${id(300)}';`);
  await meeting(310, "Terminada hoy", 0, "finished");
  await meeting(320, "Cancelada", -6, "cancelled");
  await meeting(330, "Por venir", 2, "published");
  await meeting(340, "Ensayo ajeno terminado", -5, "published");
  await db.exec(
    `update public.meetings set owner_team_id='${id(400)}',status='finished' where id='${id(340)}'`,
  );
});
afterAll(async () => await db.close());

it("lists finished meetings, says so, and never the cancelled ones", async () => {
  const { meetings } = await overview(3);
  expect(titles(meetings)).toEqual(
    expect.arrayContaining(["Por venir", "Terminada", "Terminada hoy"]),
  );
  expect(titles(meetings)).not.toContain("Cancelada");
  const finished = Object.fromEntries(
    meetings.map((row) => [row.title, row.finished]),
  );
  expect(finished).toMatchObject({
    Terminada: true,
    "Terminada hoy": true,
    "Por venir": false,
  });
});
it("what comes next never includes a finished meeting, not even today's", async () => {
  expect(titles((await overview(3)).upcoming)).toEqual(["Por venir"]);
});
it("shows it to who served and to the Pastor, without coverage figures", async () => {
  expect(titles((await overview(4)).meetings)).toEqual(["Terminada"]);
  const pastor = (await overview(1)).meetings;
  expect(titles(pastor)).toEqual(["Por venir", "Terminada", "Terminada hoy"]);
  expect(pastor.every((row) => row.total === 0)).toBe(true);
});
it("a team Responsable sees it with the figures of their team", async () => {
  const row = (await overview(5)).meetings.find((m) => m.title === "Terminada");
  expect(row).toMatchObject({ finished: true, total: 1 });
});
it("stays hidden from who was not in it and from another church", async () => {
  expect((await overview(2)).meetings).toEqual([]);
  await expect(overview(6)).rejects.toThrow(/Forbidden/);
  await expect(overview(7)).rejects.toThrow(/Forbidden/);
});
it("the patched function keeps its definer, its search_path and no access for anon", async () => {
  const { rows } = await db.query<Record<string, unknown>>(
    `select prosecdef, proconfig::text config,
       has_function_privilege('anon', oid, 'execute') anon,
       has_function_privilege('authenticated', oid, 'execute') member
     from pg_proc where oid='public.calendar_overview(uuid,date,date)'::regprocedure`,
  );
  expect(rows).toEqual([
    {
      prosecdef: true,
      config: '{"search_path=\\"\\""}',
      anon: false,
      member: true,
    },
  ]);
});
it("a finished rehearsal stays inside its team", async () => {
  for (const user of [1, 2, 4])
    expect(titles((await overview(user)).meetings)).not.toContain(
      "Ensayo ajeno terminado",
    );
});
it("tells what you served in, only yours and only what you confirmed", async () => {
  const mine = async (user: number, title = "Terminada") =>
    (await overview(user)).meetings.find((row) => row.title === title)?.served;
  expect(await mine(4)).toEqual({
    role: "Rol ficticio",
    team: "Equipo ficticio",
  });
  // Coordinación, the Pastor and the Responsable see the meeting, not the turn.
  for (const user of [1, 3, 5]) expect(await mine(user)).toBeNull();
  const set = (what: string) =>
    db.exec(`set session_replication_role=replica;
update public.assignments set ${what} where id='${id(303)}';
reset session_replication_role;`);
  for (const status of ["pending", "unavailable", "unsure"]) {
    await set(`status='${status}'`);
    expect(await mine(4), status).toBeNull();
  }
  await set("status='confirmed'");
});
it("two people in the same meeting: each one gets their own turn", async () => {
  // Already over but never closed: it counts as served too.
  await meeting(390, "Dos personas", -9, "published");
  await db.exec(`insert into public.people(id,org_id,first_name,last_name) values('${id(25)}','${org}','Otra','Ficticia');
update public.profiles set org_id='${org}',person_id='${id(25)}' where user_id='${id(5)}';
insert into public.roles(id,org_id,team_id,name) values('${id(402)}','${org}','${id(400)}','Segundo rol');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(392)}','${org}','${id(390)}','${id(400)}','${id(401)}','critical',1),('${id(393)}','${org}','${id(390)}','${id(400)}','${id(402)}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${id(394)}','${org}','${id(390)}','${id(392)}','${id(24)}','${id(400)}','${id(401)}','confirmed'),('${id(395)}','${org}','${id(390)}','${id(393)}','${id(25)}','${id(400)}','${id(402)}','confirmed');`);
  const served = async (user: number) =>
    (await overview(user)).meetings.find((m) => m.title === "Dos personas")
      ?.served;
  const team = "Equipo ficticio";
  expect(await served(4)).toEqual({ role: "Rol ficticio", team });
  expect(await served(5)).toEqual({ role: "Segundo rol", team });
  expect(await served(3)).toBeNull();
  // Replaced by someone else: no longer their turn.
  await db.exec(`set session_replication_role=replica;
update public.assignments set replaced_by_id='${id(394)}' where id='${id(395)}';
reset session_replication_role;`);
  expect(await served(5)).toBeNull();
});
it("applying the migration again changes nothing", async () => {
  const definition = async () =>
    (
      await db.query<{ d: string }>(
        "select pg_get_functiondef('public.calendar_overview(uuid,date,date)'::regprocedure) d",
      )
    ).rows[0].d;
  const before = await definition();
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218130800_calendario_reuniones_terminadas.sql",
      "utf8",
    ),
  );
  expect(await definition()).toBe(before);
});
it("finds a turn given by activity after the meeting was published again", async () => {
  await meeting(380, "Publicada dos veces", -8, "published");
  // First version: the block the assignment hangs from. Second: its copy, linked.
  await db.exec(`set session_replication_role=replica;
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values('${id(382)}','${org}','${id(380)}',2,'${id(3)}',now()-interval '8 days','Publicada dos veces',current_date-8,'10:00',now());
insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds) values('${id(383)}','${org}','${id(381)}','Actividad',1,600),('${id(384)}','${org}','${id(382)}','Actividad',1,600);
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,status) values('${id(385)}','${org}','${id(380)}','${id(383)}','${id(24)}','confirmed');
insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${id(384)}','${id(385)}');
update public.meetings set published_revision_id='${id(382)}',status='finished' where id='${id(380)}';
reset session_replication_role;`);
  const served = async () =>
    (await overview(4)).meetings.find((m) => m.title === "Publicada dos veces")
      ?.served;
  expect(await served()).toEqual({ role: null, team: null });
  // Out of the published program, it is no longer a turn.
  await db.exec(
    `set session_replication_role=replica;delete from public.block_assignment_links where assignment_id='${id(385)}';reset session_replication_role;`,
  );
  expect(await served()).toBeNull();
});
it("a day still ahead has nothing served yet", async () => {
  const { meetings, upcoming } = await overview(3);
  for (const row of [...meetings, ...upcoming])
    if (row.title === "Por venir") expect(row.served).toBeNull();
});
// The rule itself: finishing changes the state of the row and nothing else.
it("each role sees the same rows and figures before and after finishing", async () => {
  await meeting(350, "Culto", -20, "published");
  await meeting(360, "Ensayo", -19, "published");
  await meeting(370, "Programa paralelo", -20, "published");
  await db.exec(`insert into public.teams(id,org_id,name) values('${id(410)}','${org}','Otro equipo');
insert into public.roles(id,org_id,team_id,name) values('${id(411)}','${org}','${id(410)}','Otro rol');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(352)}','${org}','${id(350)}','${id(400)}','${id(401)}','critical',1),('${id(353)}','${org}','${id(350)}','${id(410)}','${id(411)}','required',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${id(354)}','${org}','${id(350)}','${id(352)}','${id(24)}','${id(400)}','${id(401)}','confirmed');
set session_replication_role=replica;
update public.meetings set owner_team_id='${id(400)}' where id='${id(360)}';
update public.meetings set parent_meeting_id='${id(350)}' where id='${id(370)}';
reset session_replication_role;`);
  // One at a time: the caller is a setting of the shared session.
  const seen = async () => {
    const rows: Record<number, Row[]> = {};
    for (const n of [1, 2, 3, 4, 5])
      rows[n] = (await overview(n, -21, -18)).meetings;
    return rows;
  };
  const before = await seen();
  expect(
    Object.values(before).map((rows) => rows.map((x) => [x.title, x.total])),
  ).toEqual([
    [["Culto", 0]],
    [],
    [["Culto", 2]],
    [["Culto", 0]],
    [
      ["Culto", 1],
      ["Ensayo", 0],
    ],
  ]);
  await db.exec(
    `update public.meetings set status='finished' where id in ('${id(350)}','${id(360)}','${id(370)}')`,
  );
  const finished = (rows: Row[]) => rows.map((x) => ({ ...x, finished: true }));
  expect(await seen()).toEqual(
    Object.fromEntries(
      Object.entries(before).map(([n, rows]) => [n, finished(rows)]),
    ),
  );
});
