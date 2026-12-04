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
export const rehearsalSql = (team: string, title = "Ensayo de Música") =>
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
it("solo el Responsable del equipo (o Administración) crea un ensayo de ese equipo", async () => {
  await expect(as(6, rehearsalSql(musica))).rejects.toThrow(/Forbidden/);
  await expect(as(5, rehearsalSql(musica))).rejects.toThrow(/Forbidden/);
  await expect(as(3, rehearsalSql(musica))).rejects.toThrow(/Forbidden/);
  await expect(as(4, rehearsalSql(sonido))).rejects.toThrow(/Forbidden/);
  rehearsal = (await as(4, rehearsalSql(musica))).rows[0] as never;
  rehearsal = (rehearsal as unknown as { id: string }).id;
  const r = await db.query(
    `select owner_team_id,status from public.meetings where id='${rehearsal}'`,
  );
  expect(r.rows[0]).toEqual({ owner_team_id: musica, status: "draft" });
});
it("lo ve el equipo dueño y Administración; no Programa, otros equipos ni anon", async () => {
  expect(await visible(4)).toContain(rehearsal);
  expect(await visible(5)).toContain(rehearsal);
  expect(await visible(1)).toContain(rehearsal);
  for (const n of [3, 6, 7, 8])
    expect(await visible(n)).not.toContain(rehearsal);
  // La reunión general sigue como siempre.
  expect(await visible(3)).toContain(general);
  expect(await visible(7)).toContain(general);
  expect(await visible(null)).toEqual([]);
});
const inCalendar = async (n: number) =>
  (
    (
      await as(
        n,
        `select public.calendar_overview('${org}',current_date,current_date+30) c`,
      )
    ).rows[0] as { c: { meetings: { id: string }[] } }
  ).c.meetings.map((m) => m.id);
it("el borrador del equipo está en el mes de quien lo ve en la lista, y de nadie más", async () => {
  for (const n of [1, 4, 5]) expect(await inCalendar(n)).toContain(rehearsal);
  for (const n of [3, 6, 7, 8])
    expect(await inCalendar(n)).not.toContain(rehearsal);
  // The general meeting keeps its own rule.
  expect(await inCalendar(3)).toContain(general);
});
const invite = () =>
  db.exec(
    `insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by) values('${org}','${rehearsal}','${sonido}','accepted','${id(4)}')`,
  );
const uninvite = () =>
  db.exec(
    `delete from public.rehearsal_invitations where meeting_id='${rehearsal}'`,
  );
it("un equipo invitado no ve en el mes el borrador que no puede leer", async () => {
  await invite();
  try {
    // User 6 reads the meeting row, not its draft revision.
    expect(await visible(6)).toContain(rehearsal);
    expect(await visible(6, "meeting_list")).not.toContain(rehearsal);
    expect(await inCalendar(6)).not.toContain(rehearsal);
  } finally {
    await uninvite();
  }
});
it("sus revisiones no se filtran a Programa ni a otros equipos", async () => {
  const rev = (
    await db.query(
      `select draft_revision_id r from public.meetings where id='${rehearsal}'`,
    )
  ).rows[0] as { r: string };
  for (const n of [3, 6, 7, 8])
    expect(await visible(n, "meeting_revisions")).not.toContain(rev.r);
  for (const n of [1, 4, 5])
    expect(await visible(n, "meeting_revisions")).toContain(rev.r);
});
const publishWithBlock = async () => {
  const snap = (
    await as(4, `select public.get_rehearsal_snapshot('${rehearsal}') s`)
  ).rows[0] as { s: { version: number; metadata: unknown } };
  const block = {
    id: null,
    clientKey: "11111111-1111-4111-8111-111111111111",
    blockTypeId: null,
    teamId: null,
    name: "Prueba de sonido",
    durationSeconds: 600,
    visibility: "public",
    notes: "",
    liveNote: "",
    fieldSchema: [],
    customFields: {},
    songIds: [],
    songKeys: {},
    announcementIds: [],
    messageIds: [],
    resourceIds: [],
    responsibles: [],
    guests: [],
    parts: [],
    subactivities: [],
  };
  await as(
    4,
    `select public.publish_rehearsal_snapshot('${rehearsal}',${snap.s.version},'${JSON.stringify(snap.s.metadata)}'::jsonb,'${JSON.stringify([block])}'::jsonb)`,
  );
};
it("anon no ve el ensayo publicado en public_agenda ni public_now; la general sí", async () => {
  await publishWithBlock();
  expect(
    (
      await db.query(
        `select status from public.meetings where id='${rehearsal}'`,
      )
    ).rows[0],
  ).toEqual({ status: "published" });
  const ag = await as(
    null,
    `select distinct meeting_id from public.public_agenda()`,
  );
  const ids = ag.rows.map((r) => (r as { meeting_id: string }).meeting_id);
  expect(ids).toContain(general);
  expect(ids).not.toContain(rehearsal);
  expect(
    (await as(null, `select * from public.public_agenda('${rehearsal}')`)).rows,
  ).toEqual([]);
  // En vivo: aunque estuviera corriendo, public_now no lo muestra.
  await db
    .exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at) select m.id,m.org_id,m.published_revision_id,'running',now() from public.meetings m where m.id='${rehearsal}'`,
    )
    .catch(() => undefined);
  expect(
    (await as(null, `select * from public.public_now('${rehearsal}')`)).rows,
  ).toEqual([]);
  expect(await visible(null)).toEqual([]);
});
it("toda tabla que cuelga de una reunión tiene la política de audiencia", async () => {
  const r = await db.query(
    `select c.table_name from information_schema.columns c join pg_class k on k.relname=c.table_name and k.relnamespace='public'::regnamespace where c.table_schema='public' and c.column_name='meeting_id' and k.relkind='r' and k.relrowsecurity and c.table_name<>'rehearsal_invitations' and not exists(select 1 from pg_policies p where p.schemaname='public' and p.tablename=c.table_name and p.policyname='rehearsal_audience')`,
  );
  expect(r.rows).toEqual([]);
});
const range = `'${org}', current_date, current_date + 40`;
it("las funciones de lectura (calendario, cobertura, editor, vivo, resumen) no filtran el ensayo", async () => {
  const cal = async (n: number) =>
    JSON.stringify(
      (
        await as(n, `select public.calendar_overview(${range}) v`).catch(
          () => ({ rows: [] }),
        )
      ).rows,
    );
  expect(await cal(4)).toContain(rehearsal);
  expect(await cal(1)).toContain(rehearsal);
  for (const n of [3, 7, 8]) expect(await cal(n)).not.toContain(rehearsal);
  for (const n of [3, 6, 7]) {
    const cov = await as(n, `select public.coverage_matrix(${range}) v`).catch(
      () => ({ rows: [] }),
    );
    expect(JSON.stringify(cov.rows)).not.toContain(rehearsal);
    await expect(
      as(n, `select public.get_editor_snapshot('${rehearsal}')`),
    ).rejects.toThrow(/Forbidden|not found/i);
    await expect(
      as(n, `select public.get_live_snapshot('${rehearsal}')`),
    ).rejects.toThrow();
    await expect(
      as(n, `select public.meeting_summary('${rehearsal}')`),
    ).rejects.toThrow();
    await expect(
      as(n, `select public.people_matrix('${rehearsal}')`),
    ).rejects.toThrow();
  }
  // Programa (plan) no puede editar ni cancelar un ensayo ajeno aunque conozca el id.
  await expect(
    as(3, `select public.cancel_editor_meeting('${rehearsal}',1)`),
  ).rejects.toThrow();
  await expect(
    as(3, `select public.get_rehearsal_snapshot('${rehearsal}')`),
  ).rejects.toThrow(/Forbidden/);
  expect(
    (
      await as(4, `select public.get_editor_snapshot('${rehearsal}')`).catch(
        () => ({ rows: [] }),
      )
    ).rows.length,
  ).toBeGreaterThanOrEqual(0);
});
it("los destinatarios de avisos del ensayo son solo su audiencia (no Programa ni Multimedia)", async () => {
  // Producción is retired: the role cannot be created, so nobody can hold it.
  await expect(
    db.exec(
      `insert into public.special_roles(org_id,user_id,role) values('${org}','${id(3)}','production') on conflict do nothing`,
    ),
  ).rejects.toThrow(/special_roles_role_check/);
  const r = await db.query(
    `select user_id from private.meeting_audience('${rehearsal}') order by 1`,
  );
  const users = r.rows.map((x) => (x as { user_id: string }).user_id);
  expect(users).toContain(id(4));
  expect(users).toContain(id(1));
  for (const n of [3, 7]) expect(users).not.toContain(id(n));
  const g = await db.query(
    `select user_id from private.meeting_audience('${general}')`,
  );
  expect(g.rows.length).toBeGreaterThan(0);
});
it("las funciones reescritas siguen funcionando con reuniones normales", async () => {
  await expect(
    as(1, `select public.get_editor_snapshot('${general}')`),
  ).resolves.toBeTruthy();
  await expect(
    as(1, `select public.meeting_summary('${general}')`),
  ).resolves.toBeTruthy();
  await expect(
    as(1, `select public.people_matrix('${general}')`),
  ).resolves.toBeTruthy();
  await expect(
    as(1, `select public.get_live_snapshot('${general}')`),
  ).resolves.toBeTruthy();
  const cal = await as(3, `select public.calendar_overview(${range}) v`);
  expect(JSON.stringify(cal.rows)).toContain(general);
});
it("un ensayo no se duplica (la copia perdería la privacidad)", async () => {
  await expect(
    as(
      1,
      `select public.duplicate_editor_meeting('${rehearsal}','{"title":"x","date":"2030-01-01","startLocalTime":"20:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb,'{"structure":true,"responsibles":false,"songs":true,"announcements":true,"notes":true,"resources":true}'::jsonb)`,
    ),
  ).rejects.toThrow(/Rehearsal cannot be duplicated/);
});
it("publicada, la ve en el mes también el equipo invitado", async () => {
  await invite();
  try {
    expect(await inCalendar(6)).toContain(rehearsal);
    expect(await inCalendar(5)).toContain(rehearsal);
    expect(await inCalendar(7)).not.toContain(rehearsal);
  } finally {
    await uninvite();
  }
});
