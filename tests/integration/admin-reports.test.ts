import { beforeAll, afterAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
let db: PGlite;
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  media = id(200),
  music = id(201),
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
function meeting(n: number, offset: number) {
  return `insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(n)}','${org}','Reunión ${n}',current_date+${offset},'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(n + 10)}','${org}','${id(n)}',1,'${id(1)}',now()+interval '${offset} days','Reunión ${n}',current_date+${offset},'10:00');
update public.meeting_revisions set published_at=now() where id='${id(n + 10)}';
update public.meetings set published_revision_id='${id(n + 10)}',status='published' where id='${id(n)}';`;
}
beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Reportes','rep-a'),('${otherOrg}','Otra','rep-b');
insert into auth.users(id) values ${[1, 3, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values('${org}','${id(1)}','approved'),('${org}','${id(3)}','approved'),('${otherOrg}','${id(7)}','approved');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${otherOrg}','${id(7)}','administer',null);
insert into public.teams(id,org_id,name) values('${media}','${org}','Media'),('${music}','${org}','Música');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}',null,'Apoyo');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio');
${meeting(300, -20)}
${meeting(301, -5)}
${meeting(302, 200)}
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
 ('${id(330)}','${org}','${id(300)}','${media}','${role}','critical',1),
 ('${id(331)}','${org}','${id(300)}','${music}','${role}','required',2),
 ('${id(332)}','${org}','${id(301)}','${media}','${role}','required',1),
 ('${id(333)}','${org}','${id(301)}','${media}','${role}','optional',2),
 ('${id(334)}','${org}','${id(302)}','${media}','${role}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status) values
 ('${id(500)}','${org}','${id(300)}','${id(330)}','${ana}','confirmed'),
 ('${id(501)}','${org}','${id(300)}','${id(331)}','${beto}','pending'),
 ('${id(502)}','${org}','${id(301)}','${id(332)}','${ana}','unavailable'),
 ('${id(503)}','${org}','${id(301)}','${id(333)}','${ana}','confirmed'),
 ('${id(504)}','${org}','${id(302)}','${id(334)}','${beto}','confirmed');`);
});
afterAll(async () => await db.close());
const report = async (
  n: number,
  from = "current_date-30",
  to = "current_date",
) =>
  (await as(n, `select public.admin_report('${org}',${from},${to}) r`))
    .rows[0] as {
    r: {
      teams: { team: string; required: number; confirmed: number }[];
      people: { person: string; assignments: number; declined: number }[];
    };
  };
it("coverage per team counts required positions in the period, confirmed ones apart", async () => {
  const { r } = await report(1);
  expect(r.teams).toEqual([
    { team: "Media", required: 2, confirmed: 1 },
    { team: "Música", required: 1, confirmed: 0 },
  ]);
});
it("load per person counts the meetings served and declined in the period", async () => {
  const { r } = await report(1);
  expect(r.people).toEqual([
    { person: "Ana Ficticia", assignments: 2, declined: 1 },
    { person: "Beto Ficticio", assignments: 1, declined: 0 },
  ]);
});
it("two posts in the same meeting count as one meeting for that person", async () => {
  await db.exec(`begin;
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(335)}','${org}','${id(300)}','${music}','${role}','optional',3);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status) values('${id(505)}','${org}','${id(300)}','${id(335)}','${ana}','confirmed');`);
  try {
    expect((await report(1)).r.people[0]).toEqual({
      person: "Ana Ficticia",
      assignments: 2,
      declined: 1,
    });
  } finally {
    await db.exec("rollback");
  }
});
it("only administrators of the organization can read it; ranges are bounded", async () => {
  await expect(report(3)).rejects.toThrow(/Forbidden/);
  await expect(report(7)).rejects.toThrow(/Forbidden/);
  await expect(
    as(null, `select public.admin_report('${org}',current_date,current_date)`),
  ).rejects.toThrow(/permission denied/);
  await expect(report(1, "current_date", "current_date-1")).rejects.toThrow(
    /Invalid range/,
  );
  await expect(report(1, "current_date-800", "current_date")).rejects.toThrow(
    /Invalid range/,
  );
});
it("onboarding counts are for administrators only", async () => {
  expect(
    (
      (await as(1, `select public.onboarding_counts('${org}') c`)).rows[0] as {
        c: unknown;
      }
    ).c,
  ).toEqual({ teams: 2, people: 2, roles: 1, meetings: 3, members: 2 });
  await expect(
    as(3, `select public.onboarding_counts('${org}')`),
  ).rejects.toThrow(/Forbidden/);
});
it("participants and groups count as one required row each under «Participantes»", async () => {
  const key = (n: number) =>
    `b0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  await db.exec(`set session_replication_role = replica;
insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${id(310)}',0,'Bienvenida',300,'${key(1)}');
insert into public.meeting_groups(id,org_id,name) values('${id(600)}','${org}','Coro');
insert into public.block_participants(org_id,meeting_id,block_key,person_id,function,status) values
 ('${org}','${id(300)}','${key(1)}','${ana}','Oración','confirmed'),
 ('${org}','${id(300)}','${key(1)}','${beto}','Lectura','pending'),
 ('${org}','${id(300)}','${key(99)}','${beto}','Huérfano','confirmed');
insert into public.block_participants(org_id,meeting_id,block_key,group_id,function,status) values('${org}','${id(300)}','${key(1)}','${id(600)}','','confirmed');
set session_replication_role = origin;`);
  const { r } = await report(1);
  expect(r.teams).toEqual([
    { team: "Media", required: 2, confirmed: 1 },
    { team: "Música", required: 1, confirmed: 0 },
    { team: "Participantes", required: 3, confirmed: 2 },
  ]);
  // The per-person load keeps counting assignments only.
  expect(r.people).toHaveLength(2);
});
