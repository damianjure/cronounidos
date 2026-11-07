import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `98000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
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
// Apertura 30 min, header «Segunda parte» (0 s, public), Foro 45 min.
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Encabezados','section-headers');
insert into auth.users(id) values ('${id(3)}');
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ('${org}','${id(3)}','approved');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values ('${org}','${id(3)}','administer',null);
insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Ana','Ficticia');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Programa','2099-11-06','11:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(3)}','2099-11-06 14:00+00','Programa','2099-11-06','11:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,visibility,kind) values
 ('${id(320)}','${org}','${rev}',0,'Apertura',1800,'public','activity'),
 ('${id(321)}','${org}','${rev}',1,'Segunda parte',0,'public','header'),
 ('${id(322)}','${org}','${rev}',2,'Foro',2700,'public','activity');
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}';
insert into public.meetings(id,org_id,title,date,start_local_time) values('${draft}','${org}','Borrador','2099-11-07','10:00');`);
});
afterAll(async () => await db.close());
const metadata = `'{"title":"Borrador","date":"2099-11-07","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}'`;
const write = (blocks: unknown[]) =>
  `select set_config('request.jwt.claim.sub','${id(3)}',false);update public.meetings set draft_revision_id=private.write_editor_revision('${draft}',${metadata},'${JSON.stringify(blocks).replace(/'/g, "''")}') where id='${draft}'`;
const block = (name: string, extra: object = {}) => ({
  name,
  durationSeconds: 300,
  visibility: "public",
  notes: "",
  ...extra,
});
it("the editor accepts a header with duration 0", async () => {
  await db.exec(
    write([
      block("Bienvenida"),
      block("Segunda parte", { kind: "header", durationSeconds: 0 }),
    ]),
  );
  const kinds = (
    await db.query(
      `select jsonb_path_query_array(private.editor_snapshot('${draft}'),'$.blocks[*].kind') as k`,
    )
  ).rows[0] as { k: string[] };
  expect(kinds.k).toEqual(["activity", "header"]);
});
it("the editor rejects a header with time, responsibles, guests or parts", async () => {
  const header = block("Sección", { kind: "header", durationSeconds: 0 });
  for (const bad of [
    { durationSeconds: 300 },
    { responsibles: [{ personId: person, teamId: null, roleId: null }] },
    { guests: [{ name: "Invitada Ficticia" }] },
    { parts: [{ name: "Parte" }] },
  ])
    await expect(db.exec(write([{ ...header, ...bad }]))).rejects.toThrow();
});
it("the public agenda leaves the header out and keeps every time", async () => {
  const rows = (
    await db.query(
      `select activity, to_char(starts_at at time zone 'UTC','HH24:MI') as at from public.public_agenda('${meeting}') order by starts_at`,
    )
  ).rows;
  expect(rows).toEqual([
    { activity: "Apertura", at: "14:00" },
    { activity: "Foro", at: "14:30" },
  ]);
});
it("the live snapshot leaves the header out and the transitions skip it", async () => {
  const snap = async () =>
    (await as(3, `select public.get_live_snapshot('${meeting}') as s`))
      .rows[0] as {
      s: {
        version: number;
        activeBlockId: string | null;
        blocks: { name: string }[];
      };
    };
  const first = (await snap()).s;
  expect(first.blocks.map((b) => b.name)).toEqual(["Apertura", "Foro"]);
  const go = async (version: number, command: string) =>
    (
      await as(
        3,
        `select public.transition_live('${meeting}',${version},'${crypto.randomUUID()}','${command}') as s`,
      )
    ).rows[0] as { s: { version: number; activeBlockId: string | null } };
  const started = (await go(first.version, "start")).s;
  expect(started.activeBlockId).toBe(id(320));
  const next = (await go(started.version, "next")).s;
  expect(next.activeBlockId).toBe(id(322));
});
it("Puntualidad lists no header", async () => {
  await db.exec(`delete from private.block_executions where meeting_id='${meeting}';delete from public.meeting_live_state where meeting_id='${meeting}';
insert into public.meeting_live_state(meeting_id,org_id,revision_id,active_block_id,status,started_at,closed_at,version) values('${meeting}','${org}','${rev}',null,'finished','2099-11-06 14:00+00','2099-11-06 15:15+00',6);
insert into private.block_executions(meeting_id,block_id,actual_started_at,actual_ended_at) values
 ('${meeting}','${id(320)}','2099-11-06 14:00+00','2099-11-06 14:30+00'),
 ('${meeting}','${id(322)}','2099-11-06 14:30+00','2099-11-06 15:15+00');`);
  const r = (
    (
      await as(
        3,
        `select public.timing_report('${org}','2099-11-01','2099-11-30') as r`,
      )
    ).rows[0] as { r: { blocks: { name: string }[] }[] }
  ).r;
  expect(r[0].blocks.map((b) => b.name)).toEqual(["Apertura", "Foro"]);
});
