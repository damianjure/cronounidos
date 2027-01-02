import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// «Quién hace Talkback» (owner, 02/01/2027): one person per meeting among those
// who already hold an A&A post. And the two base teams with their new names.
let db: PGlite;
const id = (n: number) =>
  `94000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100);
const meeting = id(300);
const ana = id(400);
const beto = id(401);
const caro = id(402);
const dani = id(403);
let music = "";
let sound = "";

// 1 admin · 2 leads A&A · 3 leads Sonido · 4 Ana (A&A) · 5 Dani (Sonido, serves)
// 6 Eva, member who does not serve · 7 another church.
async function as(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}
type Person = { id: string; name: string; roles: string[] };
type Talkback = {
  teamId: string;
  soundTeamId: string;
  canSet: boolean;
  chosen: Person | null;
  candidates: Person[];
} | null;
const read = async (n: number | null) =>
  (
    (await as(n, `select public.meeting_talkback('${meeting}') as r`))
      .rows[0] as { r: Talkback }
  ).r;
const choose = (n: number | null, person: string | null) =>
  as(
    n,
    `select public.set_meeting_talkback('${meeting}',${person ? `'${person}'` : "null"})`,
  );

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Talkback','tb-a'),('${id(101)}','Otra','tb-b');
insert into auth.users(id) values ${[1, 2, 3, 4, 5, 6, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 2, 3, 4, 5, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${id(101)}','${id(7)}','approved');
select private.ensure_base_teams('${org}');`);
  const teams = (
    await db.query<{ id: string; area_key: string }>(
      `select id, area_key from public.teams where org_id='${org}'`,
    )
  ).rows;
  music = teams.find((t) => t.area_key === "music")!.id;
  sound = teams.find((t) => t.area_key === "sound")!.id;
  await db.exec(`insert into public.roles(id,org_id,team_id,name) values('${id(210)}','${org}','${music}','Batería'),('${id(211)}','${org}','${music}','Voces'),('${id(212)}','${org}','${sound}','Operador FOH');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${caro}','${org}','Caro','Ficticia'),('${dani}','${org}','Dani','Ficticio');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${dani}',org_id='${org}' where user_id='${id(5)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${music}','${ana}'),('${org}','${music}','${beto}'),('${org}','${music}','${caro}'),('${org}','${sound}','${dani}');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(2)}','assign','${music}'),('${org}','${id(3)}','assign','${sound}'),('${id(101)}','${id(7)}','administer',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo',current_date+10,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(310)}','${org}','${meeting}',1,'${id(1)}',now()+interval '10 days','Domingo',current_date+10,'10:00');
update public.meetings set draft_revision_id='${id(310)}' where id='${meeting}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(330)}','${org}','${meeting}','${music}','${id(210)}','critical',1),('${id(331)}','${org}','${meeting}','${music}','${id(211)}','required',1),('${id(332)}','${org}','${meeting}','${sound}','${id(212)}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${id(500)}','${org}','${meeting}','${id(330)}','${ana}','${music}','${id(210)}','confirmed'),('${id(501)}','${org}','${meeting}','${id(331)}','${beto}','${music}','${id(211)}','pending'),('${id(502)}','${org}','${meeting}','${id(332)}','${dani}','${sound}','${id(212)}','confirmed');`);
});
afterAll(async () => await db.close());

it("names the base teams «A&A» and «Stream», and still knows the old names", async () => {
  const rows = (
    await db.query<{ area_key: string; name: string }>(
      `select area_key, name from public.teams where org_id='${org}'`,
    )
  ).rows;
  const byKey = Object.fromEntries(rows.map((r) => [r.area_key, r.name]));
  expect(byKey).toEqual({
    music: "A&A",
    sound: "Sonido",
    stream: "Stream",
    sound_stream: "Sonido Stream",
    multimedia: "Multimedia",
    program: "Programa",
  });
  const keys = (
    await db.query<{ k: string }>(
      `select private.area_key_for(n) as k from unnest(array['Música','A&A','a&a ','Transmisión','Stream']) with ordinality u(n,i) order by i`,
    )
  ).rows.map((r) => r.k);
  expect(keys).toEqual(["music", "music", "music", "stream", "stream"]);
});

it("offers only who holds an A&A post, and only to who assigns there", async () => {
  for (const user of [1, 2]) {
    const r = await read(user);
    expect(r).toMatchObject({
      teamId: music,
      soundTeamId: sound,
      canSet: true,
      chosen: null,
    });
    expect(r!.candidates).toEqual([
      { id: ana, name: "Ana Ficticia", roles: ["Batería"] },
      { id: beto, name: "Beto Ficticio", roles: ["Voces"] },
    ]);
  }
  expect(await read(3)).toMatchObject({ canSet: false, candidates: [] });
});

it("only who assigns in A&A chooses, and only among its posts", async () => {
  for (const user of [3, 4, 5, 6, 7])
    await expect(choose(user, ana)).rejects.toThrow(/Forbidden/);
  await expect(choose(null, ana)).rejects.toThrow(/permission denied/);
  await expect(choose(2, caro)).rejects.toThrow(/Invalid person/);
  await expect(choose(2, dani)).rejects.toThrow(/Invalid person/);
  await choose(2, beto);
  await choose(1, ana); // one person: the last choice stands
  expect((await read(2))!.chosen).toEqual({
    id: ana,
    name: "Ana Ficticia",
    roles: ["Batería"],
  });
  const kept = await db.query(
    `select a.status from public.assignments a where a.id='${id(500)}'`,
  );
  expect(kept.rows).toEqual([{ status: "confirmed" }]);
});

it("a draft says nothing to who serves; once published they see who does it", async () => {
  expect(await read(5)).toBeNull();
  expect((await read(3))!.chosen?.id).toBe(ana);
  await db.exec(
    `update public.meeting_revisions set published_at=now() where id='${id(310)}';update public.meetings set published_revision_id='${id(310)}', status='published' where id='${meeting}'`,
  );
  for (const user of [4, 5])
    expect(await read(user)).toMatchObject({
      canSet: false,
      chosen: { id: ana, roles: ["Batería"] },
      candidates: [],
    });
  expect(await read(6)).toBeNull(); // a member who does not serve that day
  await expect(read(7)).rejects.toThrow(/Forbidden/);
  await expect(read(null)).rejects.toThrow(/permission denied/);
});

it("goes back to unset when that person says «No puedo» or leaves the post", async () => {
  await db.exec(
    `update public.assignments set status='unavailable' where id='${id(500)}'`,
  );
  const r = await read(2);
  expect(r!.chosen).toBeNull();
  expect(r!.candidates.map((c) => c.id)).toEqual([beto]);
  await db.exec(
    `update public.assignments set status='confirmed' where id='${id(500)}'`,
  );
});

it("can be taken out, and a closed meeting does not change", async () => {
  await choose(2, null);
  expect((await read(2))!.chosen).toBeNull();
  await choose(2, ana);
  await db.exec(
    `update public.meetings set status='finished' where id='${meeting}'`,
  );
  await expect(choose(2, beto)).rejects.toThrow(/Meeting closed/);
  expect(await read(2)).toMatchObject({ canSet: false, chosen: { id: ana } });
});

it("says nothing to who only reads the agenda", async () => {
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(6)}','read_agenda',null)`,
  );
  expect(await read(6)).toBeNull();
});

it("applied over the old names it renames them once, and leaves a taken name alone", async () => {
  const names = async (o: string) =>
    (
      await db.query<{ n: string }>(
        `select string_agg(area_key||'='||name, ',' order by area_key) as n from public.teams where org_id='${o}' and area_key in ('music','stream')`,
      )
    ).rows[0].n;
  await db.exec(`select private.ensure_base_teams('${id(101)}');
update public.teams set name='Música' where area_key='music';
update public.teams set name='Transmisión' where area_key='stream';
insert into public.teams(org_id,name) values('${id(101)}','A&A');`);
  const file = readdirSync("supabase/migrations").find((f) =>
    f.endsWith("_equipos_aya_stream_y_talkback.sql"),
  )!;
  const migration = readFileSync(`supabase/migrations/${file}`, "utf8");
  for (let i = 0; i < 2; i++) {
    await db.exec(migration);
    expect(await names(org)).toBe("music=A&A,stream=Stream");
    expect(await names(id(101))).toBe("music=Música,stream=Stream");
  }
  // What was chosen stays.
  expect((await read(2))!.chosen?.id).toBe(ana);
});

it("the table is not read or written directly", async () => {
  await expect(as(1, `select * from public.meeting_talkbacks`)).rejects.toThrow(
    /permission denied/,
  );
  await expect(as(1, `delete from public.meeting_talkbacks`)).rejects.toThrow(
    /permission denied/,
  );
});
