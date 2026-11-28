import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Task 3.5: the Responsable of a team reads the meeting summary filtered to
// their team in the database. Everyone who read the full summary before keeps
// the exact same result: a second database built WITHOUT the new migration is
// the reference («previous function output»).
const NEW_MIGRATION = "20261216090000_meeting_summary_team_scope.sql";
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  teamA = id(200),
  teamB = id(201),
  teamZ = id(202),
  roleA = id(210),
  roleB = id(211),
  roleZ = id(212),
  ana = id(400),
  beto = id(401),
  zoe = id(402),
  m1 = id(300), // published: rows of A and B
  m2 = id(301), // published: rows of B only
  m3 = id(302), // draft (never published): rows of A
  mY = id(303); // other organization
const U = {
  admin: 1,
  planner: 3,
  integranteA: 4,
  respA: 5,
  respB: 6,
  adminY: 7,
  respZ: 8,
  pastor: 9,
  respAAlsoY: 10,
  collabA: 11,
  respAB: 12,
};
type Summary = {
  scope?: string;
  teamIds?: string[];
  positions: Record<string, number>;
  tasks: Record<string, number>;
  attention: { kind: string; label: string }[];
  live: string | null;
} & Record<string, unknown>;

async function boot(withNew: boolean) {
  const db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort()) {
    if (!withNew && f === NEW_MIGRATION) continue;
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  }
  const users = Object.values(U);
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Principal','res-a'),('${otherOrg}','Otra','res-b');
insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${users
    .filter((n) => ![U.adminY, U.respZ].includes(n))
    .map((n) => `('${org}','${id(n)}','approved')`)
    .join(
      ",",
    )},('${otherOrg}','${id(U.adminY)}','approved'),('${otherOrg}','${id(U.respZ)}','approved'),('${otherOrg}','${id(U.respAAlsoY)}','approved');
insert into public.teams(id,org_id,name) values('${teamA}','${org}','Media'),('${teamB}','${org}','Alabanza'),('${teamZ}','${otherOrg}','Zeta');
insert into public.roles(id,org_id,team_id,name) values('${roleA}','${org}','${teamA}','Cámaras'),('${roleB}','${org}','${teamB}','Voz'),('${roleZ}','${otherOrg}','${teamZ}','Foco');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${zoe}','${otherOrg}','Zoe','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(U.integranteA)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${teamA}','${ana}'),('${org}','${teamB}','${beto}');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.admin)}','administer',null),('${org}','${id(U.planner)}','plan',null),('${otherOrg}','${id(U.adminY)}','administer',null);
insert into public.area_roles(org_id,user_id,team_id,level) values
 ('${org}','${id(U.respA)}','${teamA}','responsible'),('${org}','${id(U.respB)}','${teamB}','responsible'),
 ('${org}','${id(U.respAAlsoY)}','${teamA}','responsible'),('${otherOrg}','${id(U.respZ)}','${teamZ}','responsible'),
 ('${org}','${id(U.collabA)}','${teamA}','collaborator'),
 ('${org}','${id(U.respAB)}','${teamA}','responsible'),('${org}','${id(U.respAB)}','${teamB}','responsible');
insert into public.pastor_access(org_id,user_id) values('${org}','${id(U.pastor)}');
insert into public.meetings(id,org_id,title,date,start_local_time) values
 ('${m1}','${org}','Domingo',current_date+10,'10:00'),('${m2}','${org}','Martes',current_date+12,'20:00'),
 ('${m3}','${org}','Borrador',current_date+14,'10:00'),('${mY}','${otherOrg}','Otra reunión',current_date+10,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
 ('${id(310)}','${org}','${m1}',1,'${id(U.planner)}',now()+interval '10 days','Domingo',current_date+10,'10:00'),
 ('${id(311)}','${org}','${m2}',1,'${id(U.planner)}',now()+interval '12 days','Martes',current_date+12,'20:00'),
 ('${id(312)}','${org}','${m3}',1,'${id(U.planner)}',now()+interval '14 days','Borrador',current_date+14,'10:00'),
 ('${id(313)}','${otherOrg}','${mY}',1,'${id(U.adminY)}',now()+interval '10 days','Otra reunión',current_date+10,'10:00');
update public.meetings set draft_revision_id=(select id from public.meeting_revisions r where r.meeting_id=meetings.id);
update public.meeting_revisions set published_at=now() where id in ('${id(310)}','${id(311)}','${id(313)}');
update public.meetings set published_revision_id=draft_revision_id, draft_revision_id=null where id in ('${m1}','${m2}','${mY}');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
 ('${id(330)}','${org}','${m1}','${teamA}','${roleA}','critical',1),
 ('${id(331)}','${org}','${m1}','${teamA}','${roleA}','required',2),
 ('${id(332)}','${org}','${m1}','${teamB}','${roleB}','critical',1),
 ('${id(333)}','${org}','${m1}','${teamB}','${roleB}','required',2),
 ('${id(334)}','${org}','${m2}','${teamB}','${roleB}','critical',1),
 ('${id(335)}','${org}','${m3}','${teamA}','${roleA}','critical',1),
 ('${id(336)}','${otherOrg}','${mY}','${teamZ}','${roleZ}','critical',1);
insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values
 ('${org}','${m1}','${id(331)}','${ana}','pending'),('${org}','${m1}','${id(333)}','${beto}','confirmed');
insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required) values
 ('${id(520)}','${org}','${m1}','${teamA}','Preparar lecturas',true),
 ('${id(521)}','${org}','${m1}','${teamB}','Afinar guitarras',true);`);
  return db;
}

let db: PGlite, ref: PGlite;
beforeAll(async () => {
  db = await boot(true);
  ref = await boot(false);
}, 120_000);
afterAll(async () => {
  await db.close();
  await ref.close();
});

async function as(d: PGlite, n: number | null, sql: string) {
  await d.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await d.query(sql);
  } finally {
    await d.exec("reset role");
  }
}
const read = async (d: PGlite, n: number | null, m: string) =>
  (
    (await as(d, n, `select public.meeting_summary('${m}') s`)).rows[0] as {
      s: Summary;
    }
  ).s;
const summary = (n: number | null, m = m1) => read(db, n, m);

it("Responsable de A ve solo las filas de su equipo", async () => {
  const s = await summary(U.respA);
  expect(s.scope).toBe("team");
  expect(s.teamIds).toEqual([teamA]);
  expect(s).toMatchObject({ meetingId: m1, title: "Domingo", status: "draft" });
  expect(s.positions).toEqual({
    total: 2,
    unassigned: 1,
    pending: 1,
    confirmed: 0,
    criticalUnassigned: 1,
  });
  expect(s.tasks).toEqual({
    total: 1,
    required: 1,
    requiredDone: 0,
    unclaimed: 1,
  });
  expect(s.attention).toEqual([
    { kind: "critical", label: "Cámaras · Media · sin asignar" },
    { kind: "required", label: "Cámaras · Media · por confirmar" },
    { kind: "task", label: "Preparar lecturas" },
  ]);
});

it("Responsable de A no ve nada del equipo B ni datos de toda la reunión", async () => {
  const raw = JSON.stringify(await summary(U.respA));
  for (const leak of ["Alabanza", "Voz", "Afinar guitarras", "Beto"])
    expect(raw).not.toContain(leak);
  const s = await summary(U.respA);
  for (const key of [
    "recipients",
    "assignedWithoutAccount",
    "onPublicAgenda",
    "closedBy",
  ])
    expect(s).not.toHaveProperty(key);
  // Responsable de B: lo suyo, sin una sola fila de A.
  const b = await summary(U.respB);
  expect(b.teamIds).toEqual([teamB]);
  expect(b.positions).toMatchObject({ total: 2, confirmed: 1, unassigned: 1 });
  expect(JSON.stringify(b)).not.toMatch(/Media|Cámaras|Preparar lecturas/);
});

it("quien responde por dos equipos ve la unión de ambos", async () => {
  const s = await summary(U.respAB);
  expect(s.scope).toBe("team");
  expect([...(s.teamIds ?? [])].sort()).toEqual([teamA, teamB].sort());
  expect(s.positions).toMatchObject({ total: 4 });
  expect(s.tasks).toMatchObject({ total: 2, required: 2 });
});

it("una reunión sin filas del equipo, o sin publicar, da Forbidden a su Responsable", async () => {
  // m2 solo tiene filas de B; m3 es un borrador sin publicar.
  await expect(summary(U.respA, m2)).rejects.toThrow(/Forbidden/);
  await expect(summary(U.respA, m3)).rejects.toThrow(/Forbidden/);
  expect((await summary(U.respB, m2)).positions).toMatchObject({ total: 1 });
});

it("Responsable de una organización no lee reuniones de otra, ni sabe si existen", async () => {
  // respZ (Responsable en la otra org) contra una reunión de la principal.
  const msg = async (n: number, m: string) => {
    try {
      await summary(n, m);
      return "no error";
    } catch (e) {
      return (e as Error).message;
    }
  };
  const missing = id(999);
  expect(await msg(U.respZ, m1)).toMatch(/Forbidden/);
  expect(await msg(U.respZ, m1)).toBe(await msg(U.respZ, missing));
  // respAAlsoY: Responsable de A en la principal y miembro común de la otra.
  expect(await msg(U.respAAlsoY, mY)).toMatch(/Forbidden/);
  expect(await msg(U.respAAlsoY, mY)).toBe(await msg(U.respAAlsoY, missing));
  // y el id inexistente da lo mismo para quien sí es Responsable en la reunión de otra org
  expect(await msg(U.respA, mY)).toBe(await msg(U.respA, missing));
  // Su propia organización sigue funcionando.
  expect((await summary(U.respZ, mY)).scope).toBe("team");
  expect((await summary(U.respAAlsoY, m1)).teamIds).toEqual([teamA]);
});

it("Integrante, Colabora, Pastor y anónimo no reciben nada nuevo", async () => {
  for (const n of [U.integranteA, U.collabA, U.pastor])
    await expect(summary(n)).rejects.toThrow(/Forbidden/);
  await expect(summary(null)).rejects.toThrow(/permission denied/);
  for (const n of [U.admin, U.planner, U.respA, null])
    await expect(
      as(db, n, `select public.meeting_summary_core('${m1}')`),
    ).rejects.toThrow(/permission denied/);
});

it("Administración y quien planifica reciben exactamente lo mismo que antes", async () => {
  for (const [n, m] of [
    [U.admin, m1],
    [U.admin, m2],
    [U.admin, m3],
    [U.planner, m1],
    [U.planner, m2],
    [U.planner, m3],
    [U.adminY, mY],
  ] as const) {
    const after = await read(db, n, m);
    const before = await read(ref, n, m);
    expect(after).toEqual(before);
    expect(after).not.toHaveProperty("scope");
    for (const key of [
      "recipients",
      "assignedWithoutAccount",
      "onPublicAgenda",
      "closedBy",
    ])
      expect(after).toHaveProperty(key);
  }
  // El resumen completo sigue trayendo a los dos equipos.
  expect((await read(db, U.admin, m1)).positions).toMatchObject({ total: 4 });
  // Y quien antes no entraba sigue sin entrar en la referencia.
  await expect(read(ref, U.respA, m1)).rejects.toThrow(/Forbidden/);
});

it("quien planifica y además responde por un equipo sigue viendo todo", async () => {
  await db.exec(
    `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.planner)}','${teamA}','responsible')`,
  );
  try {
    expect(await read(db, U.planner, m1)).toEqual(
      await read(ref, U.planner, m1),
    );
  } finally {
    await db.exec(
      `delete from public.area_roles where user_id='${id(U.planner)}'`,
    );
  }
});

it("un equipo archivado o un Responsable retirado dejan de ver el resumen", async () => {
  await db.exec(`update public.teams set active=false where id='${teamA}'`);
  try {
    await expect(summary(U.respA)).rejects.toThrow(/Forbidden/);
  } finally {
    await db.exec(`update public.teams set active=true where id='${teamA}'`);
  }
  await db.exec(
    `update public.area_roles set level='collaborator' where user_id='${id(U.respA)}'`,
  );
  try {
    await expect(summary(U.respA)).rejects.toThrow(/Forbidden/);
  } finally {
    await db.exec(
      `update public.area_roles set level='responsible' where user_id='${id(U.respA)}'`,
    );
  }
});
