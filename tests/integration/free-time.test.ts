import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  meeting = id(300),
  rev = id(310),
  draft = id(350),
  person = id(400);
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
// Café 30 min, a public free 5 min, Foro 45 min, an internal free 10 min, Cierre 20 min.
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Libre','free-time');
insert into auth.users(id) values ('${id(3)}');
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ('${org}','${id(3)}','approved');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values ('${org}','${id(3)}','administer',null);
insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Ana','Ficticia');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Programa','2099-11-06','11:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(3)}','2099-11-06 14:00+00','Programa','2099-11-06','11:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,visibility,kind) values
 ('${id(320)}','${org}','${rev}',0,'Café',1800,'public','activity'),
 ('${id(321)}','${org}','${rev}',1,'Cambio de panel',300,'public','free'),
 ('${id(322)}','${org}','${rev}',2,'Foro',2700,'public','activity'),
 ('${id(323)}','${org}','${rev}',3,'Preparación interna',600,'internal','free'),
 ('${id(324)}','${org}','${rev}',4,'Cierre',1200,'public','activity');
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}';
insert into public.meetings(id,org_id,title,date,start_local_time) values('${draft}','${org}','Borrador','2099-11-07','10:00');`);
});
afterAll(async () => await db.close());
it("the public agenda shows public free time as «Libre» and keeps every time", async () => {
  const rows = (
    await as(
      3,
      `select activity, is_free, to_char(starts_at at time zone 'UTC','HH24:MI') as at from public.public_agenda('${meeting}') order by starts_at`,
    )
  ).rows;
  expect(rows).toEqual([
    { activity: "Café", is_free: false, at: "14:00" },
    { activity: "Libre", is_free: true, at: "14:30" },
    { activity: "Foro", is_free: false, at: "14:35" },
    // The internal free time is hidden but still moves «Cierre» to 15:30.
    { activity: "Cierre", is_free: false, at: "15:30" },
  ]);
});
it("the live snapshot tells free time apart", async () => {
  const s = (await as(3, `select public.get_live_snapshot('${meeting}') as s`))
    .rows[0] as { s: { blocks: { name: string; kind: string }[] } };
  expect(s.s.blocks.map((b) => b.kind)).toEqual([
    "activity",
    "free",
    "activity",
    "free",
    "activity",
  ]);
});
it("Puntualidad lists free time flagged and plans it in the total", async () => {
  await db.exec(`insert into public.meeting_live_state(meeting_id,org_id,revision_id,active_block_id,status,started_at,closed_at,version) values('${meeting}','${org}','${rev}',null,'finished','2099-11-06 14:00+00','2099-11-06 15:50+00',6);
insert into private.block_executions(meeting_id,block_id,actual_started_at,actual_ended_at) values
 ('${meeting}','${id(320)}','2099-11-06 14:00+00','2099-11-06 14:30+00'),
 ('${meeting}','${id(321)}','2099-11-06 14:30+00','2099-11-06 14:35+00'),
 ('${meeting}','${id(322)}','2099-11-06 14:35+00','2099-11-06 15:20+00'),
 ('${meeting}','${id(323)}','2099-11-06 15:20+00','2099-11-06 15:30+00'),
 ('${meeting}','${id(324)}','2099-11-06 15:30+00','2099-11-06 15:50+00');`);
  const report = (
    (
      await as(
        3,
        `select public.timing_report('${org}','2099-11-01','2099-11-30') as r`,
      )
    ).rows[0] as {
      r: {
        plannedSeconds: number;
        blocks: {
          name: string;
          free: boolean;
          plannedStart: string;
          plannedSeconds: number;
        }[];
      }[];
    }
  ).r;
  expect(report[0].blocks.map((b) => [b.name, b.free])).toEqual([
    ["Café", false],
    ["Cambio de panel", true],
    ["Foro", false],
    ["Preparación interna", true],
    ["Cierre", false],
  ]);
  expect(new Date(report[0].blocks[4].plannedStart).toISOString()).toBe(
    "2099-11-06T15:30:00.000Z",
  );
  // The total is the sum of the listed blocks, free time included.
  expect(report[0].plannedSeconds).toBe(6600);
  expect(report[0].blocks.reduce((sum, b) => sum + b.plannedSeconds, 0)).toBe(
    report[0].plannedSeconds,
  );
});
it("the editor saves and returns the kind; free time takes no responsibles", async () => {
  const metadata = `'{"title":"Borrador","date":"2099-11-07","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}'`;
  const write = (blocks: unknown[]) =>
    `select set_config('request.jwt.claim.sub','${id(3)}',false);update public.meetings set draft_revision_id=private.write_editor_revision('${draft}',${metadata},'${JSON.stringify(blocks).replace(/'/g, "''")}') where id='${draft}'`;
  const block = (name: string, kind?: string) => ({
    name,
    durationSeconds: 300,
    visibility: "public",
    notes: "",
    ...(kind ? { kind } : {}),
  });
  await db.exec(write([block("Bienvenida"), block("Traslado", "free")]));
  const kinds = (
    await db.query(
      `select jsonb_path_query_array(private.editor_snapshot('${draft}'),'$.blocks[*].kind') as k`,
    )
  ).rows[0] as { k: string[] };
  // A block without kind (older clients) is an activity.
  expect(kinds.k).toEqual(["activity", "free"]);
  await expect(
    db.exec(
      write([
        {
          ...block("Traslado", "free"),
          responsibles: [{ personId: person, teamId: null, roleId: null }],
        },
      ]),
    ),
  ).rejects.toThrow("Invalid block");
  await expect(db.exec(write([block("Otro", "pausa")]))).rejects.toThrow(
    "Invalid block",
  );
});
it("duplicating a meeting keeps its free time", async () => {
  const options = JSON.stringify({
    structure: true,
    responsibles: false,
    songs: false,
    announcements: false,
    notes: false,
    resources: false,
  });
  const copy = (
    await as(
      3,
      `select jsonb_path_query_array(public.duplicate_editor_meeting('${draft}','{"title":"Copia","date":"2099-11-08","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}','${options}'),'$.blocks[*].kind') as k`,
    )
  ).rows[0] as { k: string[] };
  expect(copy.k).toEqual(["activity", "free"]);
});
