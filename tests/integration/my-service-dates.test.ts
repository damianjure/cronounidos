import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// «Mi servicio» lists every current turn of the caller in a published program,
// also one given by activity after the meeting was published again.
// Fictitious data only.
let db: PGlite;
const id = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  team = id(200),
  guestTeam = id(201),
  role = id(210),
  guestRole = id(211);
// 1 plans but does not assign, 2 Integrante of the team, 3 Coordinación without
// a person, 4 another church, 5 not approved yet, 6 suspended.
const users = [1, 2, 3, 4, 5, 6];
const person = (user: number) => id(20 + user);
type Row = {
  id: string;
  title: string;
  date: string;
  startsAt: string;
  finished: boolean;
  status: string;
};
async function as<T>(user: number, sql: string) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id(user)}',false)`,
  );
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role");
  }
}
const mine = async (user: number, church = org) =>
  (
    await as<{ v: Row[] }>(
      user,
      `select public.my_service_dates('${church}') v`,
    )
  )[0].v;
const titles = async (user: number) =>
  (await mine(user)).map((row) => row.title).sort();
// Triggers off: published content is frozen and this only prepares the scene.
const scene = (sql: string) =>
  db.exec(
    `set session_replication_role=replica;${sql};reset session_replication_role;`,
  );
/** Published twice: `n+1` and `n+2` are the versions, each with its activity. */
const meeting = (
  n: number,
  title: string,
  days: number,
  { status = "published", owner = "null", parent = "null" } = {},
) => `
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id,parent_meeting_id) values('${id(n)}','${org}','${title}',current_date+(${days}),'10:00',${owner},${parent});
${[1, 2]
  .map(
    (
      v,
    ) => `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values('${id(n + v)}','${org}','${id(n)}',${v},'${id(3)}',now()+make_interval(days=>${days}),'${title}',current_date+(${days}),'10:00',now());
insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds) values('${id(n + 2 + v)}','${org}','${id(n + v)}','Actividad',1,600);`,
  )
  .join("\n")}
update public.meetings set published_revision_id=${status === "draft" ? "null" : `'${id(n + 2)}'`},status='${status}' where id='${id(n)}';`;
/** Given by activity: it hangs from the first version and links the current one. */
const byActivity = (n: number, user: number, linked = true, k = 5) => `
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,status) values('${id(n + k)}','${org}','${id(n)}','${id(n + 3)}','${person(user)}','confirmed');
${linked ? `insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${id(n + 4)}','${id(n + k)}');` : ""}`;

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Iglesia','msd'),('${otherOrg}','Otra','msd-otra');
insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${n === 4 ? otherOrg : org}','${id(n)}','${n === 5 ? "pending" : n === 6 ? "suspended" : "approved"}')`).join(",")};
insert into public.permission_grants(org_id,subject_user_id,permission) values ${[1, 2, 3].map((n) => `('${org}','${id(n)}','read_agenda')`).join(",")},('${org}','${id(1)}','plan'),('${org}','${id(3)}','plan');
insert into public.people(id,org_id,first_name,last_name) values('${person(1)}','${org}','Una','Ficticia'),('${person(2)}','${org}','Otra','Ficticia');
update public.profiles set org_id='${org}',person_id='${person(1)}' where user_id='${id(1)}';
update public.profiles set org_id='${org}',person_id='${person(2)}' where user_id='${id(2)}';
insert into public.teams(id,org_id,name) values('${team}','${org}','Equipo ficticio'),('${guestTeam}','${org}','Equipo invitado');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Rol ficticio'),('${guestRole}','${org}','${guestTeam}','Rol invitado');
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person(2)}');`);
  await scene(`
${meeting(300, "Culto pasado", -7, { status: "finished" })}${byActivity(300, 1)}${byActivity(300, 2, true, 6)}
${meeting(310, "Culto próximo", 7)}${byActivity(310, 1)}
${meeting(320, "Ensayo pasado", -6, { owner: `'${team}'` })}${byActivity(320, 2)}
${meeting(330, "Fuera del programa", -5)}${byActivity(330, 1, false)}
${meeting(340, "Cancelada", -4, { status: "cancelled" })}${byActivity(340, 1)}
${meeting(350, "Borrador", 4, { status: "draft" })}${byActivity(350, 1)}
${meeting(360, "Reemplazada", -3)}${byActivity(360, 1)}${byActivity(360, 2, true, 6)}
update public.assignments set replaced_by_id='${id(366)}' where id='${id(365)}';
${meeting(370, "Por puesto", 3)}
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(377)}','${org}','${id(370)}','${team}','${role}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${id(378)}','${org}','${id(370)}','${id(377)}','${person(1)}','${team}','${role}','pending');
${meeting(380, "Programa paralelo", -7, { parent: `'${id(300)}'` })}${byActivity(380, 1)}${byActivity(380, 2, true, 6)}
${meeting(390, "Ensayo de otro equipo", 5, { owner: `'${team}'` })}
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(397)}','${org}','${id(390)}','${guestTeam}','${guestRole}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${id(398)}','${org}','${id(390)}','${id(397)}','${person(1)}','${guestTeam}','${guestRole}','confirmed');
insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by) values('${org}','${id(390)}','${guestTeam}','accepted','${id(3)}');
${meeting(400, "Ensayo sin mi actividad", 6, { owner: `'${team}'` })}${byActivity(400, 1, false)}`);
});
afterAll(async () => await db.close());

it("the links the screen used to read are hidden from both", async () => {
  // The reason for the function: without them a republished turn looked removed.
  for (const user of [1, 2]) {
    const [row] = await as<{ anchors: number; links: number }>(
      user,
      `select (select count(*)::int from public.meeting_blocks where id='${id(user === 1 ? 303 : 323)}') anchors,
        (select count(*)::int from public.block_assignment_links) links`,
    );
    expect(row, `user ${user}`).toEqual({ anchors: 1, links: 0 });
  }
});
it("who plans but does not assign gets every current turn, past and next", async () => {
  expect(await titles(1)).toEqual([
    "Culto pasado",
    "Culto próximo",
    "Ensayo de otro equipo",
    "Por puesto",
    "Programa paralelo",
  ]);
});
it("an Integrante gets the republished rehearsal of their team", async () => {
  expect(await titles(2)).toEqual([
    "Culto pasado",
    "Ensayo pasado",
    "Programa paralelo",
    "Reemplazada",
  ]);
});
it("a rehearsal of another team goes away when the guest team is withdrawn", async () => {
  const invitation = (status: string) =>
    scene(
      `update public.rehearsal_invitations set status='${status}' where meeting_id='${id(390)}'`,
    );
  await invitation("withdrawn");
  expect(await titles(1)).not.toContain("Ensayo de otro equipo");
  await invitation("accepted");
  expect(await titles(1)).toContain("Ensayo de otro equipo");
});
it("each row says what the list needs, with the answer of the caller", async () => {
  const rows = await mine(1);
  const find = (title: string) => rows.find((row) => row.title === title);
  const [{ d }] = (
    await db.query<{ d: string }>("select (current_date-7)::text d")
  ).rows;
  expect(find("Culto pasado")).toEqual({
    id: id(300),
    title: "Culto pasado",
    date: d,
    startsAt: expect.any(String),
    finished: true,
    status: "confirmed",
  });
  expect(find("Por puesto")).toMatchObject({
    finished: false,
    status: "pending",
  });
});
it("without a linked person there is nothing, and no other account gets in", async () => {
  expect(await mine(3)).toEqual([]);
  for (const user of [4, 5, 6])
    await expect(mine(user)).rejects.toThrow(/Forbidden/);
  await expect(mine(1, otherOrg)).rejects.toThrow(/Forbidden/);
  const { rows } = await db.query(
    `select has_function_privilege('anon', 'public.my_service_dates(uuid)', 'execute') anon,
      has_function_privilege('authenticated', 'public.my_service_dates(uuid)', 'execute') member`,
  );
  expect(rows).toEqual([{ anon: false, member: true }]);
});
it("losing access to the agenda hides the general meetings, as before", async () => {
  const grant = (sql: string) => db.exec(sql);
  await grant(
    `delete from public.permission_grants where subject_user_id='${id(2)}' and permission='read_agenda'`,
  );
  expect(await titles(2)).toEqual(["Ensayo pasado", "Programa paralelo"]);
  await grant(
    `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(2)}','read_agenda')`,
  );
});
