import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100);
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
// A meeting on `day` planned at 13:00 UTC with two activities (10 and 20 min).
function meeting(n: number, day: string, finished: boolean) {
  const m = id(n),
    rev = id(n + 10),
    a = id(n + 20),
    b = id(n + 21);
  return `insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Reunión ${n}','${day}','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${m}',1,'${id(3)}','${day} 13:00+00','Reunión ${n}','${day}','10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds) values('${a}','${org}','${rev}',0,'Bienvenida',600),('${b}','${org}','${rev}',1,'Mensaje',1200);
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${m}';
insert into public.meeting_live_state(meeting_id,org_id,revision_id,active_block_id,status,started_at,closed_at,version) values('${m}','${org}','${rev}',null,'${finished ? "finished" : "running"}','${day} 13:02+00',${finished ? `'${day} 13:30+00'` : "null"},4);
insert into private.block_executions(meeting_id,block_id,actual_started_at,actual_ended_at) values
 ('${m}','${a}','${day} 13:02+00','${day} 13:14+00'),
 ('${m}','${b}','${day} 13:14+00',${finished ? `'${day} 13:30+00'` : "null"});`;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Tiempos','timing');
insert into auth.users(id) values ${[3, 4].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[3, 4].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values ('${org}','${id(3)}','administer',null),('${org}','${id(4)}','read_agenda',null);
${meeting(300, "2030-01-05", true)}
${meeting(400, "2030-01-12", false)}
${meeting(500, "2030-03-01", true)}`);
});
afterAll(async () => await db.close());
type Report = {
  meetingId: string;
  plannedSeconds: number;
  actualSeconds: number;
  plannedStart: string;
  startedAt: string;
  blocks: {
    name: string;
    plannedStart: string;
    plannedSeconds: number;
    actualStart: string | null;
    actualSeconds: number | null;
  }[];
}[];
it("lists finished meetings in the period with planned and real times", async () => {
  const report = (
    (
      await as(
        3,
        `select public.timing_report('${org}','2030-01-01','2030-01-31') as r`,
      )
    ).rows[0] as { r: Report }
  ).r;
  expect(report.map((m) => m.meetingId)).toEqual([id(300)]);
  const [m] = report;
  expect(m.plannedSeconds).toBe(1800);
  expect(m.actualSeconds).toBe(1680);
  expect(Date.parse(m.startedAt) - Date.parse(m.plannedStart)).toBe(120000);
  expect(
    m.blocks.map((b) => ({
      name: b.name,
      planned: b.plannedSeconds,
      actual: b.actualSeconds,
      startDelay:
        (Date.parse(b.actualStart!) - Date.parse(b.plannedStart)) / 1000,
    })),
  ).toEqual([
    { name: "Bienvenida", planned: 600, actual: 720, startDelay: 120 },
    { name: "Mensaje", planned: 1200, actual: 960, startDelay: 240 },
  ]);
});
it("is only for administrators", async () => {
  await expect(
    as(4, `select public.timing_report('${org}','2030-01-01','2030-01-31')`),
  ).rejects.toThrow("Forbidden");
});
