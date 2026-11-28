import { readFileSync, readdirSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { actor, createDb, id } from "./support/e20-db";

// Plan 4.1 🔒 (tramo de almacenamiento): qué equipos participan en una reunión.
// Todo con datos ficticios sobre PGlite; nada toca el Supabase real.
const migration = "20261216120000_meeting_teams.sql";
const org = id(100);
const otherOrg = id(101);
const teamA = id(200);
const teamB = id(201);
const teamC = id(202);
const luces = id(203);
const archived = id(204);
const foreign = id(205);
const roleA = id(210);
const roleB = id(211);
const roleLuces = id(212);
const missing = id(999);

const admin = 1;
const editor = 2;
const planner = 3;
const integrante = 4;
const pastor = 5;
const consulta = 6;
const otherAdmin = 7;
const lucesLead = 8;
const everyone = [
  admin,
  editor,
  planner,
  integrante,
  pastor,
  consulta,
  otherAdmin,
  lucesLead,
];

const draft = id(300); // borrador privado, con puestos antes de la migración
const published = id(301); // publicada, con puestos de A y B antes de la migración
const rehearsal = id(302); // ensayo de Luces (borrador)
const finished = id(303);
const cancelled = id(304);
const otherMeeting = id(305);
const empty = id(306); // sin puestos: el relleno no debe crearle filas
const spare = id(307); // borrador para pruebas de reemplazo

let db: PGlite;
let backfill: string;

async function boot() {
  const database = await createDb();
  const files = readdirSync("supabase/migrations").sort();
  for (const file of files) {
    if (file !== migration)
      await database.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  const users = everyone.filter((n) => n !== otherAdmin);
  await database.exec(`
insert into public.organizations(id,name,slug) values ('${org}','Iglesia Ficticia','mt-a'),('${otherOrg}','Otra','mt-b');
insert into auth.users(id) values ${everyone.map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values
  ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(otherAdmin)}','approved');
insert into public.teams(id,org_id,name,active) values
  ('${teamA}','${org}','Sonido',true),('${teamB}','${org}','Alabanza',true),('${teamC}','${org}','Multimedia',true),
  ('${luces}','${org}','Luces',true),('${archived}','${org}','Archivado',false),('${foreign}','${otherOrg}','Ajeno',true);
insert into public.roles(id,org_id,team_id,name) values ('${roleA}','${org}','${teamA}','Consola'),('${roleB}','${org}','${teamB}','Voz'),('${roleLuces}','${org}','${luces}','Proyector');
insert into public.area_roles(org_id,team_id,user_id,level) values ('${org}','${luces}','${id(lucesLead)}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission) values
  ('${org}','${id(admin)}','administer'),('${otherOrg}','${id(otherAdmin)}','administer'),
  ('${org}','${id(editor)}','plan'),('${org}','${id(editor)}','read_content'),('${org}','${id(editor)}','read_people'),('${org}','${id(editor)}','edit_schedule'),
  ('${org}','${id(planner)}','plan'),('${org}','${id(consulta)}','read_agenda');
insert into public.pastor_access(org_id,user_id) values ('${org}','${id(pastor)}');
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values
  ('${draft}','${org}','Borrador ficticio','2030-01-05','10:00',null),
  ('${published}','${org}','Culto ficticio','2030-01-06','10:00',null),
  ('${rehearsal}','${org}','Ensayo ficticio','2030-01-07','19:00','${luces}'),
  ('${finished}','${org}','Culto cerrado','2030-01-08','10:00',null),
  ('${cancelled}','${org}','Culto cancelado','2030-01-09','10:00',null),
  ('${otherMeeting}','${otherOrg}','Reunión ajena','2030-01-10','10:00',null),
  ('${empty}','${org}','Sin puestos','2030-01-11','10:00',null),
  ('${spare}','${org}','Reemplazos','2030-01-12','10:00',null);
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values
  ('${id(400)}','${org}','${published}',1,'${id(admin)}','2030-01-06 13:00Z','Culto ficticio','2030-01-06','10:00',now()),
  ('${id(401)}','${org}','${finished}',1,'${id(admin)}','2030-01-08 13:00Z','Culto cerrado','2030-01-08','10:00',now());
update public.meetings set status='published',published_revision_id='${id(400)}' where id='${published}';
update public.meetings set status='finished',published_revision_id='${id(401)}' where id='${finished}';
update public.meetings set status='cancelled' where id='${cancelled}';
insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index) values
  ('${org}','${draft}','${teamA}','${roleA}','required',1),
  ('${org}','${published}','${teamA}','${roleA}','required',1),
  ('${org}','${published}','${teamA}','${roleA}','required',2),
  ('${org}','${published}','${teamB}','${roleB}','critical',1),
  ('${org}','${rehearsal}','${luces}','${roleLuces}','required',1);`);
  return database;
}

const as = (user: number | null, sql: string) => actor(db).as(user, sql);
const arr = (...teams: string[]) =>
  `array[${teams.map((t) => `'${t}'`).join(",")}]::uuid[]`;
const call = (
  user: number | null,
  meeting: string,
  version: number | string | null,
  teams: string,
) =>
  as(
    user,
    `select public.set_meeting_teams('${meeting}',${version === null ? "null" : version}::int,${teams}) r`,
  );
const version = async (meeting: string) =>
  Number(
    (
      await db.query<{ v: number }>(
        `select version v from public.meetings where id='${meeting}'`,
      )
    ).rows[0].v,
  );
const stored = async (meeting: string) =>
  (
    await db.query<{ t: string }>(
      `select team_id t from public.meeting_teams where meeting_id='${meeting}' order by team_id`,
    )
  ).rows.map((r) => r.t);
const sorted = (...teams: string[]) => [...teams].sort();
const read = async (user: number | null) =>
  (
    await as(
      user,
      "select meeting_id m, team_id t from public.meeting_teams order by meeting_id, team_id",
    )
  ).rows.map((r) => `${r.m}:${r.t}`);
const seen = async (user: number) =>
  (await as(user, "select id from public.meetings")).rows.map((r) => r.id);
const forbidden = { code: "P0001", message: "Forbidden" };
const denied = { code: "42501" };

beforeAll(async () => {
  // Datos previos a la migración: así se comprueba el relleno de verdad.
  db = await boot();
  const sql = readFileSync(`supabase/migrations/${migration}`, "utf8");
  await db.exec(sql);
  const match = sql.match(
    /insert into public\.meeting_teams\([^)]*\)\s+select distinct[\s\S]*?on conflict do nothing;/i,
  );
  expect(match, "la migración debe contener un relleno idempotente").not.toBe(
    null,
  );
  backfill = match![0];
});
afterAll(async () => {
  await db?.close();
});

describe("relleno desde los puestos existentes", () => {
  it("copia cada equipo de los puestos una sola vez y no inventa filas", async () => {
    expect(await stored(published)).toEqual(sorted(teamA, teamB));
    expect(await stored(draft)).toEqual([teamA]);
    expect(await stored(rehearsal)).toEqual([luces]);
    for (const none of [empty, finished, cancelled, otherMeeting, spare])
      expect(await stored(none)).toEqual([]);
  });

  it("repetirlo no cambia nada", async () => {
    const before = (
      await db.query("select * from public.meeting_teams order by 1,2,3")
    ).rows;
    await db.exec(backfill);
    await db.exec(backfill);
    expect(
      (await db.query("select * from public.meeting_teams order by 1,2,3"))
        .rows,
    ).toEqual(before);
  });
});

describe("set_meeting_teams: quién puede escribir", () => {
  it("Administración y quien puede editar reuniones guardan y leen el conjunto; devuelve la versión nueva", async () => {
    for (const [user, teams] of [
      [admin, [teamA, teamC]],
      [editor, [teamB, teamC]],
    ] as const) {
      const v = await version(spare);
      const result = (await call(user, spare, v, arr(...teams))).rows[0].r;
      expect(result).toBe(v + 1);
      expect(await version(spare)).toBe(v + 1);
      expect(await stored(spare)).toEqual(sorted(...teams));
      const rows = await read(user);
      for (const t of teams) expect(rows).toContain(`${spare}:${t}`);
    }
  });

  it.each([
    ["Responsable de Luces (sin editar reuniones)", lucesLead],
    ["quien solo planifica", planner],
    ["Integrante", integrante],
    ["Pastor", pastor],
    ["Consulta", consulta],
    ["Administración de otra iglesia", otherAdmin],
  ])("%s no puede guardar y no deja rastro", async (_name, user) => {
    const v = await version(spare);
    const before = await stored(spare);
    await expect(call(user, spare, v, arr(teamA))).rejects.toMatchObject(
      forbidden,
    );
    expect(await stored(spare)).toEqual(before);
    expect(await version(spare)).toBe(v);
  });

  it("el anónimo no puede ejecutarla ni leer", async () => {
    const v = await version(spare);
    const before = await stored(spare);
    await expect(call(null, spare, v, arr(teamA))).rejects.toMatchObject(
      denied,
    );
    await expect(read(null)).rejects.toMatchObject(denied);
    expect(await stored(spare)).toEqual(before);
    expect(await version(spare)).toBe(v);
  });

  it("una reunión inexistente, ajena o que no se ve da el mismo error", async () => {
    const results = [];
    const rehearsalVersion = await version(rehearsal);
    for (const attempt of [
      () => call(admin, missing, 1, arr(teamA)),
      () => call(admin, otherMeeting, 1, arr(teamA)),
      () => call(otherAdmin, spare, 1, arr(teamA)),
      () => call(editor, rehearsal, rehearsalVersion, arr(teamA)),
    ])
      results.push(await attempt().catch((e) => e));
    for (const r of results) expect(r).toMatchObject(forbidden);
    expect(new Set(results.map((r) => r.message)).size).toBe(1);
    expect(await stored(otherMeeting)).toEqual([]);
    expect(await stored(rehearsal)).toEqual([luces]);
  });
});

describe("set_meeting_teams: el conjunto", () => {
  it("reemplaza de forma atómica y repetir el mismo conjunto no sube la versión", async () => {
    let v = await version(spare);
    await call(admin, spare, v, arr(teamA, teamB));
    v = await version(spare);
    expect(await stored(spare)).toEqual(sorted(teamA, teamB));
    await expect(
      call(admin, spare, v, arr(teamB, teamC)),
    ).resolves.toBeTruthy();
    expect(await stored(spare)).toEqual(sorted(teamB, teamC));
    v = await version(spare);
    const same = (await call(admin, spare, v, arr(teamC, teamB))).rows[0].r;
    expect(same).toBe(v);
    expect(await version(spare)).toBe(v);
    expect(await stored(spare)).toEqual(sorted(teamB, teamC));
  });

  it("un repetido cuenta una vez y la lista vacía deja la reunión sin equipos", async () => {
    let v = await version(spare);
    await call(admin, spare, v, arr(teamA, teamA, teamB));
    expect(await stored(spare)).toEqual(sorted(teamA, teamB));
    v = await version(spare);
    await call(admin, spare, v, "array[]::uuid[]");
    expect(await stored(spare)).toEqual([]);
    expect(await version(spare)).toBe(v + 1);
  });

  it.each([
    ["de otra iglesia", () => arr(teamA, foreign)],
    ["archivado", () => arr(teamA, archived)],
    ["inexistente", () => arr(teamA, missing)],
    ["nulo dentro de la lista", () => `array['${teamA}',null]::uuid[]`],
    ["lista nula", () => "null::uuid[]"],
  ])(
    "rechaza un equipo %s y conserva lo anterior (atómico)",
    async (_name, teams) => {
      let v = await version(spare);
      await call(admin, spare, v, arr(teamB, teamC));
      v = await version(spare);
      await expect(call(admin, spare, v, teams())).rejects.toMatchObject({
        code: "P0001",
        message: "Invalid team",
      });
      expect(await stored(spare)).toEqual(sorted(teamB, teamC));
      expect(await version(spare)).toBe(v);
    },
  );

  it("una versión equivocada o nula se rechaza sin cambiar nada", async () => {
    const v = await version(spare);
    const before = await stored(spare);
    for (const wrong of [v - 1, v + 1, null]) {
      await expect(call(admin, spare, wrong, arr(teamA))).rejects.toMatchObject(
        { code: "P0001", message: "Version conflict" },
      );
    }
    expect(await stored(spare)).toEqual(before);
    expect(await version(spare)).toBe(v);
  });

  it("una reunión finalizada o cancelada no se toca", async () => {
    for (const closed of [finished, cancelled]) {
      const v = await version(closed);
      await expect(call(admin, closed, v, arr(teamA))).rejects.toMatchObject({
        code: "P0001",
        message: "Meeting closed",
      });
      expect(await stored(closed)).toEqual([]);
      expect(await version(closed)).toBe(v);
    }
  });

  it("un equipo que luego se archiva sigue guardado hasta el próximo guardado", async () => {
    const v = await version(spare);
    await call(admin, spare, v, arr(teamC));
    await db.exec(`update public.teams set active=false where id='${teamC}'`);
    expect(await stored(spare)).toEqual([teamC]);
    await db.exec(`update public.teams set active=true where id='${teamC}'`);
  });
});

describe("lectura: la misma audiencia que la reunión", () => {
  it("nadie lee filas de reuniones que no ve y todos leen las de las que ven", async () => {
    for (const user of everyone) {
      const visible = new Set(await seen(user));
      const rows = await read(user);
      const expected = (
        await db.query<{ m: string; t: string }>(
          "select meeting_id m, team_id t from public.meeting_teams order by meeting_id, team_id",
        )
      ).rows
        .filter((r) => visible.has(r.m))
        .map((r) => `${r.m}:${r.t}`);
      expect(rows, `usuario ${user}`).toEqual(expected);
    }
  });

  it("casos concretos: borrador privado, ensayo, publicada y otra iglesia", async () => {
    const meetings = async (user: number) => [
      ...new Set((await read(user)).map((r) => r.split(":")[0])),
    ];
    // Administración ve todo lo de su iglesia, incluido el ensayo.
    expect(await meetings(admin)).toEqual(
      expect.arrayContaining([draft, published, rehearsal]),
    );
    expect(await meetings(admin)).not.toContain(otherMeeting);
    // Quien edita ve borradores, pero no el ensayo de un equipo ajeno.
    expect(await meetings(editor)).toEqual(
      expect.arrayContaining([draft, published]),
    );
    expect(await meetings(editor)).not.toContain(rehearsal);
    // El Responsable de Luces ve su ensayo y no los borradores privados.
    expect(await meetings(lucesLead)).toEqual([rehearsal]);
    // Consulta lee solo lo publicado; Integrante sin lectura de agenda, nada.
    expect(await meetings(consulta)).toEqual([published]);
    expect(await meetings(integrante)).toEqual([]);
    // Otra iglesia no ve nada de la primera.
    expect(await meetings(otherAdmin)).toEqual([]);
  });
});

describe("sin escritura directa", () => {
  it.each([admin, editor, otherAdmin, null])(
    "insert, update y delete directos fallan para %s",
    async (user) => {
      const before = (
        await db.query("select * from public.meeting_teams order by 1,2,3")
      ).rows;
      for (const sql of [
        `insert into public.meeting_teams(org_id,meeting_id,team_id) values ('${org}','${spare}','${teamA}')`,
        `update public.meeting_teams set team_id='${teamC}' where meeting_id='${published}'`,
        `delete from public.meeting_teams where meeting_id='${published}'`,
      ]) {
        await expect(as(user, sql)).rejects.toMatchObject(denied);
      }
      expect(
        (await db.query("select * from public.meeting_teams order by 1,2,3"))
          .rows,
      ).toEqual(before);
    },
  );
});

describe("integridad", () => {
  it("la tabla tiene RLS, no admite filas cruzadas y borra con la reunión", async () => {
    const flags = (
      await db.query<{ r: boolean }>(
        `select relrowsecurity r from pg_class where oid='public.meeting_teams'::regclass`,
      )
    ).rows[0];
    expect(flags.r).toBe(true);
    await expect(
      db.exec(
        `insert into public.meeting_teams(org_id,meeting_id,team_id) values ('${org}','${spare}','${foreign}')`,
      ),
    ).rejects.toThrow();
    await expect(
      db.exec(
        `insert into public.meeting_teams(org_id,meeting_id,team_id) values ('${otherOrg}','${spare}','${teamA}')`,
      ),
    ).rejects.toThrow();
    await db.exec(
      `insert into public.meeting_teams(org_id,meeting_id,team_id) values ('${org}','${spare}','${teamA}') on conflict do nothing`,
    );
    await expect(
      db.exec(
        `insert into public.meeting_teams(org_id,meeting_id,team_id) values ('${org}','${spare}','${teamA}')`,
      ),
    ).rejects.toThrow();
    const grants = (
      await db.query<{ a: boolean; d: boolean }>(
        `select has_function_privilege('anon','public.set_meeting_teams(uuid,integer,uuid[])','execute') a,
                has_function_privilege('authenticated','public.set_meeting_teams(uuid,integer,uuid[])','execute') d`,
      )
    ).rows[0];
    expect(grants).toEqual({ a: false, d: true });
    await db.exec(`delete from public.meetings where id='${empty}'`);
    expect(await stored(empty)).toEqual([]);
  });
});

describe("lo existente sigue igual", () => {
  it("crear una reunión no crea filas de equipos y su versión sirve para guardarlos", async () => {
    const meta = JSON.stringify({
      title: "Reunión nueva",
      date: "2030-02-01",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    });
    const created = (
      await as(
        editor,
        `select public.create_editor_meeting('${org}','${meta}'::jsonb,null) r`,
      )
    ).rows[0].r as { meetingId: string; version: number };
    expect(await stored(created.meetingId)).toEqual([]);
    const next = (
      await call(editor, created.meetingId, created.version, arr(teamA, teamB))
    ).rows[0].r;
    expect(next).toBe(created.version + 1);
    expect(await stored(created.meetingId)).toEqual(sorted(teamA, teamB));
    // Los puestos siguen siendo independientes: guardar equipos no los toca.
    expect(
      (
        await db.query(
          `select 1 from public.meeting_required_positions where meeting_id='${created.meetingId}'`,
        )
      ).rows,
    ).toEqual([]);
  });
});
