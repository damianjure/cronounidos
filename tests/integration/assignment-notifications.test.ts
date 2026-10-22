import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  team = id(200),
  role = id(210),
  meeting = id(300),
  rev1 = id(310),
  rev2 = id(311),
  block1 = id(320),
  block2 = id(321),
  position = id(330),
  position2 = id(331),
  ana = id(400),
  beto = id(401),
  sinCuenta = id(402),
  asgAna = id(500),
  asgBlock = id(501),
  asgSinCuenta = id(502),
  asgBeto = id(503);
// Users: 1 admin, 3 planner, 4 Ana (linked), 6 Beto (linked), 7 other org.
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
const notices = async (n: number) =>
  (
    await as(
      n,
      "select kind,assignment_id,payload_json from public.assignment_notifications order by created_at,kind",
    )
  ).rows as {
    kind: string;
    assignment_id: string;
    payload_json: Record<string, string>;
  }[];
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Avisos','avisos-a'),('${otherOrg}','Otra','avisos-b');
insert into auth.users(id) values ${[1, 3, 4, 6, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(7)}','approved');
insert into public.teams(id,org_id,name) values('${team}','${org}','Media');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Operador de stream');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${sinCuenta}','${org}','Sin','Cuenta');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${otherOrg}','${id(7)}','administer',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión pública',current_date+5,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
 ('${rev1}','${org}','${meeting}',1,'${id(3)}','2099-10-25T13:00:00Z','Reunión pública','2099-10-25','10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,team_id) values('${block1}','${org}','${rev1}',0,'Bienvenida',600,'${team}');
insert into public.block_details(org_id,block_id,notes) values('${org}','${block1}','Nota privada del bloque');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${meeting}','${team}','${role}','critical',1),('${position2}','${org}','${meeting}','${team}','${role}','required',2);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asgAna}','${org}','${meeting}','${position}','${ana}'),('${asgSinCuenta}','${org}','${meeting}','${position2}','${sinCuenta}');
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id) values('${asgBlock}','${org}','${meeting}','${block1}','${ana}','${team}');`);
});
afterAll(async () => await db.close());
it("a draft-only meeting notifies nobody, even with assignments", async () => {
  expect(await notices(4)).toEqual([]);
  expect(
    (
      await db.query(
        "select count(*)::int n from public.assignment_notifications",
      )
    ).rows,
  ).toEqual([{ n: 0 }]);
});
it("publishing notifies each linked person once, with a safe payload", async () => {
  await db.exec(
    `update public.meeting_revisions set published_at=now() where id='${rev1}';update public.meetings set published_revision_id='${rev1}',status='published' where id='${meeting}';`,
  );
  const rows = await notices(4);
  expect(rows.map((r) => [r.kind, r.assignment_id]).sort()).toEqual(
    [
      ["assigned", asgAna],
      ["assigned", asgBlock],
    ].sort(),
  );
  const position = rows.find((r) => r.assignment_id === asgAna)!;
  expect(position.payload_json).toMatchObject({
    title: "Reunión pública",
    date: "2099-10-25",
    time: "10:00",
    team: "Media",
    role: "Operador de stream",
  });
  expect(JSON.stringify(rows)).not.toContain("Nota privada");
  // People without an account cannot receive in-app notices.
  expect(
    (
      await db.query(
        `select count(*)::int n from public.assignment_notifications where assignment_id='${asgSinCuenta}'`,
      )
    ).rows,
  ).toEqual([{ n: 0 }]);
});
it("republishing without changes does not duplicate notices", async () => {
  await db.exec(
    `update public.meetings set status='published' where id='${meeting}';`,
  );
  expect(await notices(4)).toHaveLength(2);
});
it("a new published revision notifies removed blocks and schedule changes, never draft-only edits", async () => {
  await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
 ('${rev2}','${org}','${meeting}',2,'${id(3)}','2099-10-25T14:30:00Z','Reunión pública','2099-10-25','11:30');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,team_id) values('${block2}','${org}','${rev2}',0,'Otra actividad',600,'${team}');
update public.meetings set draft_revision_id='${rev2}' where id='${meeting}';`);
  expect(await notices(4)).toHaveLength(2);
  await db.exec(
    `update public.meeting_revisions set published_at=now() where id='${rev2}';update public.meetings set published_revision_id='${rev2}',draft_revision_id=null where id='${meeting}';`,
  );
  const rows = await notices(4);
  expect(
    rows
      .slice(2)
      .map((r) => [r.kind, r.assignment_id])
      .sort(),
  ).toEqual(
    [
      ["removed", asgBlock],
      ["schedule_changed", asgAna],
    ].sort(),
  );
  expect(
    rows.find((r) => r.kind === "schedule_changed")!.payload_json,
  ).toMatchObject({ time: "11:30", previousTime: "10:00" });
});
it("a replacement notifies the new person; someone who declined is not told they were removed", async () => {
  await db.exec(`update public.assignments set replaced_by_id='${asgBeto}' where id='${asgSinCuenta}';
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${asgBeto}','${org}','${meeting}','${position2}','${beto}');`);
  expect((await notices(6)).map((r) => r.kind)).toEqual(["assigned"]);
  const before = (await notices(6)).length;
  await db.exec(
    `update public.assignments set status='unavailable',responded_at=now() where id='${asgBeto}';update public.assignments set replaced_by_id=null where id='${asgSinCuenta}';update public.assignments set replaced_by_id='${asgSinCuenta}' where id='${asgBeto}';`,
  );
  expect(await notices(6)).toHaveLength(before);
});
it("cancelling the meeting tells current assignees it was cancelled", async () => {
  await db.exec(
    `update public.meetings set status='cancelled' where id='${meeting}';`,
  );
  const last = (await notices(4)).at(-1)!;
  expect(last).toMatchObject({
    kind: "meeting_cancelled",
    assignment_id: asgAna,
  });
});
it("RLS: own notices only, read flag is the only writable column, no inserts, anon denied", async () => {
  // Admin and planner only get planning notices (T5), never someone else's own notices.
  for (const user of [1, 3])
    expect(
      (await notices(user)).every((n) => n.kind.startsWith("planner_")),
    ).toBe(true);
  expect((await notices(7)).length).toBe(0);
  await expect(
    as(null, "select * from public.assignment_notifications"),
  ).rejects.toThrow(/permission denied/);
  const updated = await as(
    4,
    "update public.assignment_notifications set read_at=now() where read_at is null returning id",
  );
  expect(updated.rows.length).toBeGreaterThan(0);
  expect(
    (
      await as(
        6,
        "update public.assignment_notifications set read_at=now() where user_id<>auth.uid() returning id",
      )
    ).rows,
  ).toEqual([]);
  await expect(
    as(4, "update public.assignment_notifications set kind='removed'"),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(
      4,
      `insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json) values('${org}','${id(4)}','${meeting}','assigned','{}')`,
    ),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(4, "delete from public.assignment_notifications"),
  ).rejects.toThrow(/permission denied/);
});
it("internal notice state and reconcile function are not callable by clients", async () => {
  await expect(
    as(4, "select * from private.assignment_notice_state"),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(4, `select private.reconcile_assignment_notices('${meeting}')`),
  ).rejects.toThrow(/permission denied/);
});
it("suspending and re-approving a member never fakes a removal or a new assignment", async () => {
  const m2 = id(600),
    r2 = id(610),
    p2 = id(630),
    a2 = id(640);
  await db.exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${m2}','${org}','Segunda reunión',current_date+9,'09:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values('${r2}','${org}','${m2}',1,'${id(3)}','2099-11-01T12:00:00Z','Segunda reunión','2099-11-01','09:00',now());
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${p2}','${org}','${m2}','${team}','${role}','critical');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values('${a2}','${org}','${m2}','${p2}','${ana}');
update public.meetings set published_revision_id='${r2}',status='published' where id='${m2}';`);
  const count = async () =>
    (
      await db.query<{ n: number }>(
        `select count(*)::int n from public.assignment_notifications where meeting_id='${m2}'`,
      )
    ).rows[0].n;
  expect(await count()).toBe(1);
  await db.exec(
    `update public.memberships set status='suspended' where user_id='${id(4)}';update public.meetings set status='published' where id='${m2}';`,
  );
  expect(await count()).toBe(1);
  await db.exec(
    `update public.memberships set status='approved' where user_id='${id(4)}';update public.meetings set status='published' where id='${m2}';`,
  );
  expect(await count()).toBe(1);
});
it("publishing many assignments reconciles once per meeting, not once per row", async () => {
  const m3 = id(700),
    r3 = id(710);
  const blocks = Array.from({ length: 40 }, (_, i) => id(720 + i));
  await db.exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${m3}','${org}','Reunión grande',current_date+12,'09:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values('${r3}','${org}','${m3}',1,'${id(3)}','2099-11-08T12:00:00Z','Reunión grande','2099-11-08','09:00',null);
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,team_id) values ${blocks.map((b, i) => `('${b}','${org}','${r3}',${i},'Bloque ${i}',60,'${team}')`).join(",")};
insert into public.assignments(org_id,meeting_id,block_id,person_id,team_id) select '${org}','${m3}',b.id,p.id,'${team}' from public.meeting_blocks b cross join (values('${ana}'::uuid),('${beto}'::uuid)) p(id) where b.revision_id='${r3}';`);
  const started = performance.now();
  await db.exec(
    `update public.meeting_revisions set published_at=now() where id='${r3}';update public.meetings set published_revision_id='${r3}',status='published' where id='${m3}';update public.assignments set responded_at=null where meeting_id='${m3}';`,
  );
  // 80 row triggers: one reconcile per meeting keeps this well under a second.
  expect(performance.now() - started).toBeLessThan(1500);
  expect(
    (
      await db.query<{ n: number }>(
        `select count(*)::int n from public.assignment_notifications where meeting_id='${m3}'`,
      )
    ).rows[0].n,
  ).toBe(80);
});
it("the rollout baseline marks visible assignments as told without creating notices", async () => {
  const before = (
    await db.query<{ n: number }>(
      "select count(*)::int n from public.assignment_notifications",
    )
  ).rows[0].n;
  await db.exec(
    readFileSync(
      "supabase/migrations/20261022190000_assignment_notice_baseline.sql",
      "utf8",
    ),
  );
  expect(
    (
      await db.query<{ n: number }>(
        "select count(*)::int n from public.assignment_notifications",
      )
    ).rows[0].n,
  ).toBe(before);
});
