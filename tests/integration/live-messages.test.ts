import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  music = id(200),
  voices = id(201),
  other = id(202),
  ana = id(400),
  beto = id(401),
  caro = id(402),
  meeting = id(300),
  rev = id(310),
  block = id(320);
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
const send = (n: number, target: string, team: string | null, body: string) =>
  as(
    n,
    `select public.send_live_message('${meeting}','${target}',${team ? `'${team}'` : "null"},'${body}') as id`,
  );
async function snapshot(n: number) {
  return (
    (await as(n, `select public.get_live_snapshot('${meeting}') as s`))
      .rows[0] as {
      s: {
        stageMessage: { body: string } | null;
        messageTeams: { id: string; name: string }[];
      };
    }
  ).s;
}
async function inbox(n: number) {
  return (
    await as(
      n,
      `select kind, payload_json from public.assignment_notifications where kind='live_message' order by created_at`,
    )
  ).rows as { kind: string; payload_json: Record<string, string> }[];
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  // 3 = operator, 4 = Ana (Música), 6 = Beto (Voces), 7 = Caro (Música, declined).
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Mensajes','live-msg');
insert into auth.users(id) values ${[3, 4, 6, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[3, 4, 6, 7].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${music}','${org}','Música'),('${voices}','${org}','Voces'),('${other}','${org}','Niños');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${caro}','${org}','Caro','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
update public.profiles set person_id='${caro}',org_id='${org}' where user_id='${id(7)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
 ('${org}','${id(3)}','operate_live',null),('${org}','${id(4)}','read_agenda',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Celebración',current_date+3,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(3)}',now()+interval '3 days','Celebración',current_date+3,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds) values('${block}','${org}','${rev}',0,'Alabanza',1200);
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status) values
 ('${id(500)}','${org}','${meeting}','${block}','${ana}','${music}','confirmed'),
 ('${id(501)}','${org}','${meeting}','${block}','${beto}','${voices}','pending'),
 ('${id(502)}','${org}','${meeting}','${block}','${caro}','${music}','unavailable');
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}';`);
});
afterAll(async () => await db.close());
it("only operators send; others are refused", async () => {
  await expect(send(4, "stage", null, "Hola")).rejects.toThrow("Forbidden");
});
it("the stage shows one message at a time until cleared", async () => {
  await send(3, "stage", null, "Ir cerrando");
  expect((await snapshot(4)).stageMessage?.body).toBe("Ir cerrando");
  await send(3, "stage", null, "Estirar 2 min");
  expect((await snapshot(4)).stageMessage?.body).toBe("Estirar 2 min");
  const open = await db.query(
    `select count(*)::int as n from public.live_messages where target='stage' and cleared_at is null`,
  );
  expect((open.rows[0] as { n: number }).n).toBe(1);
  await as(3, `select public.clear_live_message('${meeting}')`);
  expect((await snapshot(4)).stageMessage).toBeNull();
  // Stage messages never reach anyone's inbox.
  expect(await inbox(4)).toEqual([]);
});
it("a team message reaches only that team's assigned people, never declines", async () => {
  await send(3, "team", music, "Subir al escenario");
  expect(await inbox(4)).toEqual([
    {
      kind: "live_message",
      payload_json: expect.objectContaining({
        message: "Subir al escenario",
        audience: "Música",
        title: "Celebración",
        date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    },
  ]);
  expect(await inbox(6)).toEqual([]);
  expect(await inbox(7)).toEqual([]);
});
it("a message to everyone reaches every assigned team, not the sender", async () => {
  await send(3, "all", null, "Cortar ya");
  expect((await inbox(4)).map((n) => n.payload_json.message)).toEqual([
    "Subir al escenario",
    "Cortar ya",
  ]);
  expect((await inbox(6)).map((n) => n.payload_json.audience)).toEqual([
    "Todos los equipos",
  ]);
  expect(await inbox(3)).toEqual([]);
  expect(await inbox(7)).toEqual([]);
});
it("teams to choose from are the meeting's teams, for operators only", async () => {
  expect((await snapshot(3)).messageTeams).toEqual([
    { id: music, name: "Música" },
    { id: voices, name: "Voces" },
  ]);
  expect((await snapshot(4)).messageTeams).toEqual([]);
});
it("rejects long text, foreign teams and closed meetings", async () => {
  await expect(send(3, "all", null, "x".repeat(81))).rejects.toThrow(
    "Invalid message",
  );
  await expect(send(3, "team", other, "Hola")).rejects.toThrow(
    "Invalid target",
  );
  await db.exec(
    `insert into public.meeting_live_state(meeting_id,org_id,revision_id,active_block_id,status,started_at,closed_at,version) values('${meeting}','${org}','${rev}',null,'finished',now(),now(),3);`,
  );
  await expect(send(3, "stage", null, "Tarde")).rejects.toThrow(
    "Meeting not live",
  );
});
