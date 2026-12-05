import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  musica = id(200),
  sonido = id(201),
  multimedia = id(202),
  role = id(210),
  pAna = id(400),
  pBeto = id(401),
  pCarla = id(402),
  pDiego = id(403),
  general = id(300),
  genRev = id(310);
// Users: 1 admin, 3 Programa (plan), 4 Responsable Música, 5 colaborador Música,
// 6 Responsable Sonido, 7 Responsable Multimedia, 8 integrante Sonido (roster).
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
const rehearsalSql = (team: string, title = "Ensayo de Música") =>
  `select (public.create_team_rehearsal('${team}','{"title":"${title}","date":"${new Date(Date.now() + 8 * 864e5).toISOString().slice(0, 10)}","startLocalTime":"20:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb)->>'id') id`;
let rehearsal: string;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Ensayos','ens-a');
insert into auth.users(id) values ${[1, 3, 4, 5, 6, 7, 8].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6, 7, 8].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${musica}','${org}','Música'),('${sonido}','${org}','Sonido'),('${multimedia}','${org}','Multimedia');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${musica}','Guitarra');
insert into public.people(id,org_id,first_name,last_name) values('${pAna}','${org}','Ana','Ficticia'),('${pBeto}','${org}','Beto','Ficticio'),('${pCarla}','${org}','Carla','Ficticia'),('${pDiego}','${org}','Diego','Ficticio');
update public.profiles set person_id='${pAna}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${pBeto}',org_id='${org}' where user_id='${id(8)}';
update public.profiles set person_id='${pCarla}',org_id='${org}' where user_id='${id(5)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sonido}','${pBeto}');
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(4)}','${musica}','responsible'),('${org}','${id(5)}','${musica}','collaborator'),('${org}','${id(6)}','${sonido}','responsible'),('${org}','${id(7)}','${multimedia}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${org}','${id(3)}','read_agenda',null),('${org}','${id(8)}','read_agenda',null),('${org}','${id(4)}','read_agenda',null),('${org}','${id(5)}','read_agenda',null),('${org}','${id(6)}','read_agenda',null),('${org}','${id(7)}','read_agenda',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${general}','${org}','Domingo',current_date+10,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${genRev}','${org}','${general}',1,'${id(3)}',now()+interval '10 days','Domingo',current_date+10,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(320)}','${org}','${genRev}','Alabanza','activity','public',600,1);
update public.meeting_revisions set published_at=now() where id='${genRev}';
update public.meetings set published_revision_id='${genRev}',status='published' where id='${general}';`);
});
afterAll(async () => await db.close());
const visible = async (n: number | null, table = "meetings") =>
  (
    await as(n, `select id from public.${table} order by 1`).catch(() => ({
      rows: [],
    }))
  ).rows.map((r) => (r as { id: string }).id);
// Guard: every function that takes a meeting id must refuse another team's
// private rehearsal, whatever general permission the caller holds. A function
// redefined or created after the readers patch (20261117110000) can lose the
// `private.rehearsal_ok` gate, which is how these leaked before.
const byMeeting = [
  "get_live_relay",
  "get_repertoire",
  "live_control_candidates",
  "live_substitute_candidates",
  "meeting_summary",
  "get_live_snapshot",
  "get_editor_snapshot",
  "people_matrix",
  "live_can_take_control",
  "list_meeting_observations",
  "list_participation",
  "live_lyrics_updates",
  "lyrics_review_status",
  "list_task_suggestions",
];
// Refusing is either an error or an empty answer (nothing of the rehearsal).
const nothing = (rows: unknown[]) => {
  const v = (rows[0] as { v?: unknown } | undefined)?.v;
  return (
    rows.length === 0 ||
    v === null ||
    v === false ||
    (Array.isArray(v) && v.length === 0)
  );
};
it("las funciones por reunión no responden por un ensayo ajeno", async () => {
  rehearsal = (
    (await as(4, rehearsalSql(musica))).rows[0] as unknown as { id: string }
  ).id;
  for (const fn of byMeeting)
    for (const u of [3, 7, 8]) {
      const res = await as(u, `select public.${fn}('${rehearsal}') v`).catch(
        () => null,
      );
      if (res) expect(nothing(res.rows), `${fn} como usuario ${u}`).toBe(true);
    }
  await expect(
    as(3, `select public.claim_live_control('${rehearsal}', null)`),
  ).rejects.toThrow();
  await expect(
    as(3, `select public.accept_live_offer('${rehearsal}')`),
  ).rejects.toThrow();
  // El equipo dueño sí la lee.
  await expect(
    as(4, `select public.get_live_relay('${rehearsal}') v`),
  ).resolves.toBeTruthy();
});

// Sweep: every public function that takes a meeting id plus other arguments
// must answer an outsider about another team's rehearsal with an authorization
// error (not just any error, which could be a bad argument), or with nothing.
it("ninguna función con p_meeting y más argumentos responde por un ensayo ajeno", async () => {
  rehearsal = (
    (await as(4, rehearsalSql(musica))).rows[0] as unknown as { id: string }
  ).id;
  const fns = (
    await db.query(`
    select p.proname, p.proargnames names,
      (select array_agg(format_type(t, null) order by o)
         from unnest(string_to_array(p.proargtypes::text,' ')::oid[]) with ordinality u(t,o)) types
    from pg_proc p
    where p.pronamespace='public'::regnamespace and p.prokind='f'
      and has_function_privilege('authenticated',p.oid,'execute')
      and p.pronargs > 1 and p.proargnames is not null
      and exists (select 1 from unnest(p.proargnames) n
                  where n in ('p_meeting','p_meeting_id','p_target_meeting'))
    order by 1`)
  ).rows as { proname: string; names: string[]; types: string[] }[];
  expect(fns.length).toBeGreaterThan(40);
  const literal = (name: string, type: string) => {
    if (name.startsWith("p_meeting") || name === "p_target_meeting")
      return `'${rehearsal}'::uuid`;
    if (type === "text") return "''::text";
    if (type === "jsonb") return "'{}'::jsonb";
    if (["integer", "bigint", "smallint"].includes(type)) return "0";
    if (type === "boolean") return "false";
    if (type.startsWith("timestamp")) return "now()";
    if (type === "date") return "current_date";
    if (type === "uuid[]") return "array[]::uuid[]";
    return `null::${type}`;
  };
  const leaks: string[] = [];
  for (const f of fns) {
    const args = f.names.map((n, i) => literal(n, f.types[i])).join(",");
    for (const u of [3, 7, 8]) {
      try {
        await as(u, `select public.${f.proname}(${args}) v`);
        leaks.push(`${f.proname} respondió al usuario ${u}`);
      } catch (e) {
        if (!/Forbidden|not found|permission/i.test(String(e)))
          leaks.push(`${f.proname}: ${String(e).slice(0, 80)}`);
      }
    }
  }
  expect(leaks).toEqual([]);
});

// The sweep above leaves the team empty, so a function that checks the team
// first never reaches its meeting lookup. Ask again with real teams, as the
// Programa Responsible too: role test of 05/12/2026 found list_area_prep and
// get_team_block_notes answering after a redefinition dropped their gate.
it("tampoco responde cuando se le pasa un equipo real", async () => {
  await db.exec(
    `insert into public.teams(id,org_id,name,area_key) values('${id(203)}','${org}','Programa','program');
     insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(3)}','${id(203)}','responsible')`,
  );
  rehearsal = (
    (await as(4, rehearsalSql(musica))).rows[0] as unknown as { id: string }
  ).id;
  const fns = (
    await db.query(`
    select p.proname, p.proargnames names,
      (select array_agg(format_type(t, null) order by o)
         from unnest(string_to_array(p.proargtypes::text,' ')::oid[]) with ordinality u(t,o)) types
    from pg_proc p
    where p.pronamespace='public'::regnamespace and p.prokind='f'
      and has_function_privilege('authenticated',p.oid,'execute')
      and p.proargnames @> array['p_team']
      and exists (select 1 from unnest(p.proargnames) n
                  where n in ('p_meeting','p_meeting_id','p_target_meeting'))
    order by 1`)
  ).rows as { proname: string; names: string[]; types: string[] }[];
  const answered: string[] = [];
  for (const f of fns)
    for (const [u, team] of [
      [3, musica],
      [3, sonido],
      [6, sonido],
      [8, sonido],
    ] as const) {
      const args = f.names
        .slice(0, f.types.length)
        .map((n, i) => {
          if (n === "p_team") return `'${team}'::uuid`;
          if (["p_meeting", "p_meeting_id", "p_target_meeting"].includes(n))
            return `'${rehearsal}'::uuid`;
          const t = f.types[i];
          if (t === "text") return "''::text";
          if (t === "boolean") return "false";
          if (t === "uuid[]") return "array[]::uuid[]";
          return `null::${t}`;
        })
        .join(",");
      const res = await as(u, `select public.${f.proname}(${args}) v`).catch(
        () => null,
      );
      if (res && !nothing(res.rows))
        answered.push(`${f.proname} (usuario ${u})`);
    }
  expect([...new Set(answered)]).toEqual([]);
});

// Same hole on a write: a Music lead could go on to share the repertoire of a
// rehearsal that is not theirs (only its empty list stopped the probe).
it("un líder de música no comparte el repertorio de un ensayo ajeno", async () => {
  const other = (
    (await as(6, rehearsalSql(sonido, "Ensayo de Sonido"))).rows[0] as {
      id: string;
    }
  ).id;
  await expect(
    as(4, `select public.share_repertoire('${other}'::uuid)`),
  ).rejects.toThrow(/Forbidden/);
});
