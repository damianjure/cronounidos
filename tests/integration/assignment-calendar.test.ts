import { beforeAll, afterAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  role = id(210),
  ana = id(400),
  beto = id(401);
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
function published(meeting: number, offset: number, blocks: number[]) {
  const rev = meeting + 10;
  return `insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(meeting)}','${org}','Reunión ${meeting}',current_date+${offset},'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(rev)}','${org}','${id(meeting)}',1,'${id(3)}',date_trunc('day',now())+interval '${offset} days 13 hours','Reunión ${meeting}',current_date+${offset},'10:00');
${blocks.map((d, i) => `insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds) values('${org}','${id(rev)}',${i},'Bloque ${i}',${d});`).join("\n")}
update public.meeting_revisions set published_at=now() where id='${id(rev)}';
update public.meetings set published_revision_id='${id(rev)}',status='published' where id='${id(meeting)}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${id(meeting + 30)}','${org}','${id(meeting)}','${team}','${role}','critical');`;
}
beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Calendario','cal-a');
insert into auth.users(id) values ${[3, 4, 6].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[3, 4, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${team}','${org}','Media');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Cámaras');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(3)}','plan',null);
${published(300, 5, [600, 1200])}
${published(301, 12, [])}
${published(302, -10, [600])}
insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(303)}','${org}','Borrador',current_date+3,'10:00');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${id(333)}','${org}','${id(303)}','${team}','${role}','critical');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id) values
 ('${id(500)}','${org}','${id(300)}','${id(330)}','${ana}'),
 ('${id(501)}','${org}','${id(301)}','${id(331)}','${ana}'),
 ('${id(502)}','${org}','${id(302)}','${id(332)}','${ana}'),
 ('${id(503)}','${org}','${id(303)}','${id(333)}','${ana}');`);
});
afterAll(async () => await db.close());
it("lists only my upcoming assignments in published plans, with times from the plan", async () => {
  const rows = (
    await as(
      4,
      "select * from public.my_assignment_calendar() order by starts_at",
    )
  ).rows as Record<string, unknown>[];
  expect(rows.map((r) => r.assignment_id)).toEqual([id(500), id(501)]);
  const [first, second] = rows;
  expect(first).toMatchObject({
    title: "Reunión 300",
    role: "Cámaras",
    team: "Media",
    status: "pending",
  });
  // Ends after the plan's total duration; an empty plan defaults to two hours.
  expect(
    (new Date(first.ends_at as string).getTime() -
      new Date(first.starts_at as string).getTime()) /
      60000,
  ).toBe(30);
  expect(
    (new Date(second.ends_at as string).getTime() -
      new Date(second.starts_at as string).getTime()) /
      60000,
  ).toBe(120);
});
it("declined assignments leave the calendar; others' assignments never appear", async () => {
  await as(
    4,
    `select public.confirm_assignment('${id(501)}','unavailable','Viajo ese día')`,
  );
  expect(
    (await as(4, "select assignment_id from public.my_assignment_calendar()"))
      .rows,
  ).toEqual([{ assignment_id: id(500) }]);
  expect(
    (await as(6, "select * from public.my_assignment_calendar()")).rows,
  ).toEqual([]);
  expect(
    (await as(3, "select * from public.my_assignment_calendar()")).rows,
  ).toEqual([]);
  await expect(
    as(null, "select * from public.my_assignment_calendar()"),
  ).rejects.toThrow(/permission denied/);
});
it("gives the start of the assigned activity: the plan's start plus the earlier activities", async () => {
  await db.exec("begin");
  try {
    await db.exec(`insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,role_id)
 select '${id(510)}','${org}','${id(300)}',b.id,'${ana}','${team}','${role}'
 from public.meeting_blocks b where b.revision_id='${id(310)}' and b.sort_order=1;`);
    const rows = (
      await as(
        4,
        "select assignment_id, starts_at, activity_starts_at from public.my_assignment_calendar() where meeting_id='" +
          id(300) +
          "'",
      )
    ).rows as {
      assignment_id: string;
      starts_at: string;
      activity_starts_at: string | null;
    }[];
    const turn = rows.find((r) => r.assignment_id === id(510))!;
    // Block 0 lasts 600 s, so the second activity starts ten minutes in.
    expect(
      (new Date(turn.activity_starts_at!).getTime() -
        new Date(turn.starts_at).getTime()) /
        60000,
    ).toBe(10);
    // A post that hangs from no activity has no turn time of its own.
    expect(
      rows.find((r) => r.assignment_id === id(500))!.activity_starts_at,
    ).toBeNull();
  } finally {
    await db.exec("rollback");
  }
});
