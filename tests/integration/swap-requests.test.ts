import { beforeAll, afterAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
let db: PGlite;
const id = (n: number) =>
  `94000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  otherTeam = id(201),
  role = id(210),
  ana = id(400),
  beto = id(401),
  carla = id(402),
  meeting = id(300),
  rev = id(310),
  position = id(330),
  assignment = id(500);
// Users: 3 planner, 4 Ana (assigned), 5 leader of the team, 6 Beto, 8 Carla (other team).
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
const kinds = async (user: number, kind: string) =>
  (
    await db.query<{ payload_json: Record<string, string> }>(
      `select payload_json from public.assignment_notifications where user_id='${id(user)}' and kind='${kind}'`,
    )
  ).rows;
beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Cambios','swap-a');
insert into auth.users(id) values ${[3, 4, 5, 6, 8].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[3, 4, 5, 6, 8].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${team}','${org}','Media'),('${otherTeam}','${org}','Alabanza');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Cámaras');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${carla}','${org}','Carla','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
update public.profiles set person_id='${carla}',org_id='${org}' where user_id='${id(8)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${ana}'),('${org}','${team}','${beto}'),('${org}','${otherTeam}','${carla}');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(3)}','plan',null),('${org}','${id(3)}','assign',null),('${org}','${id(3)}','read_people',null),('${org}','${id(5)}','assign','${team}'),('${org}','${id(5)}','read_people','${team}');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo',current_date+7,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(3)}',now()+interval '7 days','Domingo',current_date+7,'10:00');
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${position}','${org}','${meeting}','${team}','${role}','critical');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${assignment}','${org}','${meeting}','${position}','${ana}');`);
});
afterAll(async () => await db.close());
it("only the assigned person proposes someone from the same team", async () => {
  await expect(
    as(
      6,
      `select public.request_swap('${assignment}','${beto}','Me surgió un viaje')`,
    ),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(4, `select public.request_swap('${assignment}','${carla}',null)`),
  ).rejects.toThrow(/same team/);
  await expect(
    as(4, `select public.request_swap('${assignment}','${ana}',null)`),
  ).rejects.toThrow(/same team|Invalid/);
  await as(
    4,
    `select public.request_swap('${assignment}','${beto}','Me surgió un viaje')`,
  );
  await expect(
    as(4, `select public.request_swap('${assignment}','${beto}',null)`),
  ).rejects.toThrow(/pending/);
});
it("planning hears about the request; the request is visible to them and the requester only", async () => {
  for (const user of [3, 5]) {
    const rows = await kinds(user, "planner_swap_request");
    expect(rows).toHaveLength(1);
    expect(rows[0].payload_json).toMatchObject({
      person: "Ana Ficticia",
      proposedPerson: "Beto Ficticio",
      role: "Cámaras",
    });
  }
  const count = async (n: number) =>
    (
      (await as(n, "select count(*)::int n from public.swap_requests"))
        .rows[0] as { n: number }
    ).n;
  expect([
    await count(4),
    await count(3),
    await count(5),
    await count(6),
    await count(8),
  ]).toEqual([1, 1, 1, 0, 0]);
  await expect(
    as(4, "update public.swap_requests set status='approved'"),
  ).rejects.toThrow(/permission denied/);
});
it("a member cannot approve; the leader approves and the replacement follows Puestos rules", async () => {
  const request = (
    await db.query<{ id: string }>("select id from public.swap_requests")
  ).rows[0].id;
  await expect(
    as(4, `select public.decide_swap('${request}',true)`),
  ).rejects.toThrow(/Forbidden/);
  await as(5, `select public.decide_swap('${request}',true)`);
  const rows = (
    await db.query<{
      person_id: string;
      replaced_by_id: string | null;
      status: string;
    }>(
      `select person_id,replaced_by_id,status from public.assignments where position_id='${position}' order by replaced_by_id nulls last`,
    )
  ).rows;
  expect(rows.map((r) => [r.person_id, r.replaced_by_id === null])).toEqual([
    [ana, false],
    [beto, true],
  ]);
  expect(rows[1].status).toBe("pending");
  expect(
    (await db.query("select status,decided_by from public.swap_requests")).rows,
  ).toEqual([{ status: "approved", decided_by: id(5) }]);
  expect((await kinds(6, "assigned")).length).toBe(1);
  // Ana asked for it: the approval is her only notice.
  expect((await kinds(4, "removed")).length).toBe(0);
  expect((await kinds(4, "swap_approved")).length).toBe(1);
  await expect(
    as(5, `select public.decide_swap('${request}',false)`),
  ).rejects.toThrow(/not pending/);
});
it("a rejected request tells the requester, who can cancel a new one", async () => {
  const current = (
    await db.query<{ id: string }>(
      `select id from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0].id;
  await as(
    6,
    `select public.request_swap('${current}','${ana}','Cambio de turno')`,
  );
  const request = (
    await db.query<{ id: string }>(
      "select id from public.swap_requests where status='pending'",
    )
  ).rows[0].id;
  await as(3, `select public.decide_swap('${request}',false)`);
  expect((await kinds(6, "swap_rejected")).length).toBe(1);
  await as(6, `select public.request_swap('${current}','${ana}',null)`);
  const again = (
    await db.query<{ id: string }>(
      "select id from public.swap_requests where status='pending'",
    )
  ).rows[0].id;
  await as(6, `select public.cancel_swap('${again}')`);
  expect(
    (
      await db.query(
        `select status from public.swap_requests where id='${again}'`,
      )
    ).rows,
  ).toEqual([{ status: "cancelled" }]);
});
it("candidates are teammates only, and only for the assignee", async () => {
  const current = (
    await db.query<{ id: string; person_id: string }>(
      `select id,person_id from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0];
  const owner = current.person_id === beto ? 6 : 4;
  const names = (
    await as(owner, `select name from public.swap_candidates('${current.id}')`)
  ).rows as { name: string }[];
  expect(names.map((n) => n.name)).toEqual([
    owner === 6 ? "Ana Ficticia" : "Beto Ficticio",
  ]);
  expect(
    (await as(8, `select * from public.swap_candidates('${current.id}')`)).rows,
  ).toEqual([]);
});
it("approval re-checks that the proposed person still belongs to the team", async () => {
  const current = (
    await db.query<{ id: string; person_id: string }>(
      `select id,person_id from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0];
  await db.exec(
    `update public.assignments set status='pending',responded_at=null where id='${current.id}'`,
  );
  const owner = current.person_id === beto ? 6 : 4;
  const mate = current.person_id === beto ? ana : beto;
  await as(owner, `select public.request_swap('${current.id}','${mate}',null)`);
  const request = (
    await db.query<{ id: string }>(
      "select id from public.swap_requests where status='pending'",
    )
  ).rows[0].id;
  // Preparación como el sistema (sin identidad de usuario): desactivar a una
  // persona es de Administración y la sesión de la prueba arrastra al último actor.
  await db.exec(
    "reset role; select set_config('request.jwt.claim.sub','',false)",
  );
  await db.exec(`update public.people set active=false where id='${mate}'`);
  await expect(
    as(5, `select public.decide_swap('${request}',true)`),
  ).rejects.toThrow(/stale/i);
  await db.exec(`update public.people set active=true where id='${mate}'`);
});
it("after «No puedo» a replacement can still be proposed, approved and told (tanda 4)", async () => {
  await db.exec(
    "reset role; select set_config('request.jwt.claim.sub','',false)",
  );
  await db.exec(
    `update public.swap_requests set status='cancelled' where status='pending';
     delete from public.assignment_notifications where kind='swap_approved'`,
  );
  const current = (
    await db.query<{ id: string; person_id: string }>(
      `select id,person_id from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0];
  await db.exec(
    `update public.assignments set status='unavailable',responded_at=now() where id='${current.id}'`,
  );
  const owner = current.person_id === beto ? 6 : 4;
  const mate = current.person_id === beto ? ana : beto;
  await as(owner, `select public.request_swap('${current.id}','${mate}',null)`);
  const request = (
    await db.query<{ id: string }>(
      "select id from public.swap_requests where status='pending'",
    )
  ).rows[0].id;
  await as(5, `select public.decide_swap('${request}',true)`);
  const successor = (
    await db.query<{ person_id: string; status: string }>(
      `select person_id,status from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows;
  expect(successor).toEqual([{ person_id: mate, status: "pending" }]);
  const told = await kinds(owner, "swap_approved");
  expect(told).toHaveLength(1);
  expect(told[0].payload_json).toMatchObject({
    role: "Cámaras",
    proposedPerson: mate === beto ? "Beto Ficticio" : "Ana Ficticia",
  });
  // Operational notice: it expires 48 h after the meeting closes.
  await db.exec(
    `update public.meetings set status='cancelled' where id='${meeting}'`,
  );
  await db.exec(
    "select private.expire_operational_notices(clock_timestamp() + interval '49 hours')",
  );
  expect(await kinds(owner, "swap_approved")).toHaveLength(0);
});
it("someone taken off the team cannot hand over the post; approval shows the published plan", async () => {
  const system = () =>
    db.exec("reset role; select set_config('request.jwt.claim.sub','',false)");
  await system();
  await db.exec(
    `update public.swap_requests set status='cancelled' where status='pending';
     delete from public.assignment_notifications where kind='swap_approved';
     update public.meetings set status='published' where id='${meeting}'`,
  );
  const current = (
    await db.query<{ id: string; person_id: string }>(
      `select id,person_id from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0];
  await db.exec(
    `update public.assignments set status='unavailable',responded_at=now() where id='${current.id}'`,
  );
  const owner = current.person_id === beto ? 6 : 4;
  const mate = current.person_id === beto ? ana : beto;
  const leave = () =>
    db.exec(
      `delete from public.team_memberships where team_id='${team}' and person_id='${current.person_id}'`,
    );
  const join = () =>
    db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${current.person_id}') on conflict do nothing`,
    );
  await leave();
  await expect(
    as(owner, `select public.request_swap('${current.id}','${mate}',null)`),
  ).rejects.toThrow(/Invalid swap/);
  expect(
    (await as(owner, `select * from public.swap_candidates('${current.id}')`))
      .rows,
  ).toEqual([]);
  // Leaving the team after asking makes the request stale too.
  await system();
  await join();
  await as(owner, `select public.request_swap('${current.id}','${mate}',null)`);
  const request = (
    await db.query<{ id: string }>(
      "select id from public.swap_requests where status='pending'",
    )
  ).rows[0].id;
  await system();
  await leave();
  await expect(
    as(5, `select public.decide_swap('${request}',true)`),
  ).rejects.toThrow(/not pending/i);
  await system();
  await join();
  await as(owner, `select public.request_swap('${current.id}','${mate}',null)`);
  const second = (
    await db.query<{ id: string }>(
      "select id from public.swap_requests where status='pending'",
    )
  ).rows[0].id;
  await system();
  // A draft nobody has published never reaches the requester.
  const draft = id(311);
  await db.exec(
    `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${draft}','${org}','${meeting}',2,'${id(3)}',now()+interval '9 days','Borrador secreto',current_date+9,'18:00');
     update public.meetings set draft_revision_id='${draft}' where id='${meeting}'`,
  );
  await as(5, `select public.decide_swap('${second}',true)`);
  const [told] = await kinds(owner, "swap_approved");
  expect(told.payload_json).toMatchObject({ title: "Domingo", time: "10:00" });
});
it("rejection shows the published plan, never a draft", async () => {
  await db.exec(
    "reset role; select set_config('request.jwt.claim.sub','',false)",
  );
  await db.exec(
    `update public.swap_requests set status='cancelled' where status='pending';
     delete from public.assignment_notifications where kind='swap_rejected';
     update public.meetings set status='published' where id='${meeting}'`,
  );
  const current = (
    await db.query<{ id: string; person_id: string }>(
      `select id,person_id from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0];
  const owner = current.person_id === beto ? 6 : 4;
  const mate = current.person_id === beto ? ana : beto;
  await db.exec(
    `update public.assignments set status='confirmed',responded_at=now() where id='${current.id}';
     insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${ana}'),('${org}','${team}','${beto}') on conflict do nothing`,
  );
  await as(owner, `select public.request_swap('${current.id}','${mate}',null)`);
  const request = (
    await db.query<{ id: string }>(
      "select id from public.swap_requests where status='pending'",
    )
  ).rows[0].id;
  // Its own unpublished draft: the member has not seen it.
  const draft = id(311);
  await db.exec(
    `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${draft}','${org}','${meeting}',2,'${id(3)}',now()+interval '9 days','Borrador secreto',current_date+9,'18:00') on conflict do nothing;
     update public.meetings set draft_revision_id='${draft}' where id='${meeting}'`,
  );
  await as(5, `select public.decide_swap('${request}',false)`);
  const published = (
    await db.query<{ title: string; date: string; time: string }>(
      `select title,local_date::text as date,to_char(start_local_time,'HH24:MI') as time from public.meeting_revisions where id='${rev}'`,
    )
  ).rows[0];
  const told = await kinds(owner, "swap_rejected");
  expect(told).toHaveLength(1);
  expect(told[0].payload_json).toMatchObject(published);
});
it("approving a swap tells the requester once, not twice", async () => {
  await db.exec(
    "reset role; select set_config('request.jwt.claim.sub','',false)",
  );
  await db.exec(
    `update public.swap_requests set status='cancelled' where status='pending';
     update public.meetings set status='published' where id='${meeting}';
     insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${ana}'),('${org}','${team}','${beto}') on conflict do nothing`,
  );
  const current = (
    await db.query<{ id: string; person_id: string }>(
      `select id,person_id from public.assignments where position_id='${position}' and replaced_by_id is null`,
    )
  ).rows[0];
  const owner = current.person_id === beto ? 6 : 4;
  const mate = current.person_id === beto ? ana : beto;
  await db.exec(
    `update public.assignments set status='confirmed',responded_at=now() where id='${current.id}';
     delete from public.assignment_notifications where user_id='${id(owner)}'`,
  );
  await as(owner, `select public.request_swap('${current.id}','${mate}',null)`);
  const request = (
    await db.query<{ id: string }>(
      "select id from public.swap_requests where status='pending'",
    )
  ).rows[0].id;
  await as(5, `select public.decide_swap('${request}',true)`);
  const told = (
    await db.query<{ kind: string }>(
      `select kind from public.assignment_notifications where user_id='${id(owner)}' and assignment_id='${current.id}' order by kind`,
    )
  ).rows.map((row) => row.kind);
  expect(told).toEqual(["swap_approved"]);
});
