import { existsSync, readFileSync, readdirSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { actor, createDb, id } from "./support/e20-db";

// Plan 6.1 🔒 (DECISIONS 25/11/2026, «Formaciones del Responsable y «Equipo
// listo»»): formaciones del equipo. Todo con datos ficticios sobre PGlite;
// nada toca el Supabase real. La consulta de disponibilidad y la asignación son
// las de siempre: una formación solo elige a quién se consulta y con qué
// función, nunca asigna.
const migration = "20261216150000_team_formations.sql";
const org = id(100);
const otherOrg = id(101);
const sonido = id(200);
const alabanza = id(201);
const ajeno = id(202);
const consola = id(210);
const bateria = id(211);
const voz = id(212);
const otraFuncion = id(213);
const ana = id(400);
const beto = id(401);
const ajena = id(402);
const meeting = id(300);
// Fechas relativas: la consulta de disponibilidad solo acepta días futuros.
let day: string;
let day2: string;

const admin = 1;
const coordinator = 2;
const respSonido = 3;
const respAlabanza = 4;
const integrante = 5;
const otherAdmin = 6;
const anaUser = 7;
const betoUser = 8;
const everyone = [
  admin,
  coordinator,
  respSonido,
  respAlabanza,
  integrante,
  otherAdmin,
  anaUser,
  betoUser,
];

let db: PGlite;

async function boot() {
  const database = await createDb();
  ({ d: day, e: day2 } = (
    await database.query<{ d: string; e: string }>(
      "select (current_date + 10)::text d, (current_date + 11)::text e",
    )
  ).rows[0]);
  for (const file of readdirSync("supabase/migrations").sort()) {
    if (file !== migration)
      await database.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  const local = everyone.filter((n) => n !== otherAdmin);
  await database.exec(`
insert into public.organizations(id,name,slug) values ('${org}','Iglesia Ficticia','tf-a'),('${otherOrg}','Otra','tf-b');
insert into auth.users(id) values ${everyone.map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values
  ${local.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(otherAdmin)}','approved');
insert into public.teams(id,org_id,name,active) values
  ('${sonido}','${org}','Sonido',true),('${alabanza}','${org}','Alabanza',true),('${ajeno}','${otherOrg}','Ajeno',true);
insert into public.roles(id,org_id,team_id,name) values
  ('${consola}','${org}','${sonido}','Consola'),('${bateria}','${org}','${sonido}','Batería'),
  ('${otraFuncion}','${org}','${sonido}','Proyección'),('${voz}','${org}','${alabanza}','Voz');
insert into public.people(id,org_id,first_name,last_name) values
  ('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${ajena}','${org}','Ajena','Ficticia');
insert into public.team_memberships(org_id,team_id,person_id) values
  ('${org}','${sonido}','${ana}'),('${org}','${sonido}','${beto}'),('${org}','${alabanza}','${ajena}');
insert into public.team_member_roles(org_id,team_id,person_id,role_id) values
  ('${org}','${sonido}','${ana}','${consola}'),('${org}','${sonido}','${beto}','${bateria}'),
  ('${org}','${alabanza}','${ajena}','${voz}');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(anaUser)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(betoUser)}';
insert into public.area_roles(org_id,team_id,user_id,level) values
  ('${org}','${sonido}','${id(respSonido)}','responsible'),
  ('${org}','${alabanza}','${id(respAlabanza)}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
  ('${org}','${id(admin)}','administer',null),
  ('${otherOrg}','${id(otherAdmin)}','administer',null),
  ('${org}','${id(coordinator)}','plan',null),
  ('${org}','${id(respSonido)}','assign','${sonido}'),
  ('${org}','${id(respSonido)}','read_people','${sonido}'),
  ('${org}','${id(respSonido)}','confirm','${sonido}'),
  ('${org}','${id(respSonido)}','read_agenda',null),
  ('${org}','${id(respAlabanza)}','assign','${alabanza}'),
  ('${org}','${id(respAlabanza)}','read_people','${alabanza}'),
  ('${org}','${id(respAlabanza)}','read_agenda',null),
  ('${org}','${id(integrante)}','read_agenda',null),
  ('${org}','${id(anaUser)}','read_agenda',null),
  ('${org}','${id(betoUser)}','read_agenda',null);
insert into public.meetings(id,org_id,title,date,start_local_time,status,published_revision_id) values
  ('${meeting}','${org}','Culto ficticio','${day}','10:00','draft',null);
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values
  ('${id(500)}','${org}','${meeting}',1,'${id(admin)}','${day} 13:00Z','Culto ficticio','${day}','10:00',now());
update public.meetings set status='published',published_revision_id='${id(500)}' where id='${meeting}';
insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index) values
  ('${org}','${meeting}','${sonido}','${consola}','required',1),
  ('${org}','${meeting}','${sonido}','${bateria}','required',1);
`);
  return database;
}

const as = (user: number | null, sql: string) => actor(db).as(user, sql);
const forbidden = { code: "42501", message: "Forbidden" };
const denied = { code: "42501" };

const list = async (user: number) =>
  (await as(user, `select public.list_team_formations('${sonido}') r`)).rows[0]
    .r as {
    canKeep: boolean;
    formations: {
      id: string;
      name: string;
      members: { personId: string; roleId: string; name: string }[];
    }[];
  };
const save = (
  user: number | null,
  formation: string | null,
  name: string,
  members: { personId: string; roleId: string }[],
  team = sonido,
) =>
  as(
    user,
    `select public.save_team_formation('${team}',${formation ? `'${formation}'` : "null"},'${name}','${JSON.stringify(members)}'::jsonb) r`,
  );
const saved = async (team = sonido) =>
  (
    await db.query<{ n: number }>(
      `select count(*)::int n from private.team_formations where team_id='${team}'`,
    )
  ).rows[0].n;
const memberRows = async () =>
  (
    await db.query<{ p: string; r: string }>(
      "select person_id p, role_id r from private.team_formation_members order by person_id",
    )
  ).rows.map((x) => `${x.p}:${x.r}`);
const known = async (user: number) => {
  const data = await list(user);
  return data.formations.map((f) => f.name);
};
const requests = async (user: number) =>
  (
    await as(
      user,
      "select team_id, date::text d, role_name, answer from public.list_my_availability_requests()",
    )
  ).rows;
const assignments = async () =>
  (
    await db.query<{ r: string; s: string }>(
      `select role_id r, status::text s from public.assignments where meeting_id='${meeting}' order by role_id`,
    )
  ).rows;

beforeAll(async () => {
  db = await boot();
  // Sin la migración la base sigue en pie: cada regla falla por su motivo.
  if (existsSync(`supabase/migrations/${migration}`))
    await db.exec(readFileSync(`supabase/migrations/${migration}`, "utf8"));
  // Como esta se aplica al final, sus funciones quedarían sin los códigos de
  // error: se repite esa migración (no hace nada sobre lo ya codificado).
  await db.exec(
    readFileSync(
      "supabase/migrations/20270218120300_codigos_error_estables.sql",
      "utf8",
    ),
  );
});
afterAll(async () => {
  await db?.close();
});

describe("formaciones: guardar, leer, editar y borrar", () => {
  it("el Responsable guarda una formación con nombre y personas con su función", async () => {
    await save(respSonido, null, "Banda completa", [
      { personId: ana, roleId: consola },
      { personId: beto, roleId: bateria },
    ]);
    const data = await list(respSonido);
    expect(data.canKeep).toBe(true);
    expect(data.formations).toHaveLength(1);
    expect(data.formations[0].name).toBe("Banda completa");
    expect(
      data.formations[0].members.map((m) => `${m.personId}:${m.roleId}`),
    ).toEqual([`${ana}:${consola}`, `${beto}:${bateria}`]);
  });

  it("editar reemplaza las personas y el nombre", async () => {
    const formation = (await list(respSonido)).formations[0].id;
    await save(respSonido, formation, "Trío", [
      { personId: ana, roleId: consola },
    ]);
    const data = await list(respSonido);
    expect(data.formations).toHaveLength(1);
    expect(data.formations[0].name).toBe("Trío");
    expect(data.formations[0].members.map((m) => m.personId)).toEqual([ana]);
    expect(await memberRows()).toEqual([`${ana}:${consola}`]);
  });

  it("borrar quita la formación y sus personas", async () => {
    const formation = (await list(respSonido)).formations[0].id;
    await as(respSonido, `select public.delete_team_formation('${formation}')`);
    expect((await list(respSonido)).formations).toEqual([]);
    expect(await memberRows()).toEqual([]);
    expect(await saved()).toBe(0);
  });

  it("una formación puede empezar vacía y se completa después", async () => {
    await save(respSonido, null, "Banda completa", []);
    const formation = (await list(respSonido)).formations[0].id;
    expect((await list(respSonido)).formations[0].members).toEqual([]);
    await save(respSonido, formation, "Banda completa", [
      { personId: ana, roleId: consola },
      { personId: beto, roleId: bateria },
    ]);
    expect((await list(respSonido)).formations[0].members).toHaveLength(2);
  });
});

describe("solo el Responsable del equipo guarda formaciones", () => {
  it("Administración lee la lista pero no puede guardar", async () => {
    const data = await list(admin);
    expect(data.canKeep).toBe(false);
    expect(data.formations).toEqual([]);
    await expect(
      save(admin, null, "De Admin", [{ personId: ana, roleId: consola }]),
    ).rejects.toMatchObject(forbidden);
    expect(await saved()).toBe(1);
  });

  it.each([
    ["Responsable de otro equipo", respAlabanza],
    ["Coordinador de reunión", coordinator],
    ["Integrante", integrante],
    ["Administración de otra iglesia", otherAdmin],
  ])("%s no puede guardar ni borrar", async (_name, user) => {
    const formation = (await list(respSonido)).formations[0].id;
    const before = await memberRows();
    await expect(
      save(user, null, "Intento", [{ personId: ana, roleId: consola }]),
    ).rejects.toMatchObject(forbidden);
    await expect(
      save(user, formation, "Cambiada", [{ personId: beto, roleId: bateria }]),
    ).rejects.toMatchObject(forbidden);
    await expect(
      as(user, `select public.delete_team_formation('${formation}')`),
    ).rejects.toMatchObject(forbidden);
    expect(await saved()).toBe(1);
    expect(await memberRows()).toEqual(before);
    expect(await known(respSonido)).toEqual(["Banda completa"]);
  });

  it("la anónima no puede ejecutar ni leer", async () => {
    await expect(
      as(null, `select public.list_team_formations('${sonido}')`),
    ).rejects.toMatchObject(denied);
    await expect(
      as(
        null,
        `select public.save_team_formation('${sonido}',null,'Anónima','[]'::jsonb)`,
      ),
    ).rejects.toMatchObject(denied);
  });
});

describe("validaciones de la formación", () => {
  const invalid = { code: "CU509", message: "Invalid formation" };
  const before = () => memberRows();

  it.each([
    ["nombre vacío", "", [{ personId: ana, roleId: consola }]],
    [
      "nombre de 61 letras",
      "x".repeat(61),
      [{ personId: ana, roleId: consola }],
    ],
    [
      "la misma persona dos veces",
      "Repetida",
      [
        { personId: ana, roleId: consola },
        { personId: ana, roleId: otraFuncion },
      ],
    ],
    ["persona de otro equipo", "Ajena", [{ personId: ajena, roleId: voz }]],
    [
      "una función que la persona no tiene en el equipo",
      "Función inventada",
      [{ personId: ana, roleId: bateria }],
    ],
    [
      "una función de otro equipo",
      "Función de otro",
      [{ personId: ana, roleId: voz }],
    ],
  ])("rechaza %s sin tocar lo guardado", async (_name, name, members) => {
    const snapshot = await before();
    await expect(save(respSonido, null, name, members)).rejects.toMatchObject(
      invalid,
    );
    expect(await before()).toEqual(snapshot);
    expect(await saved()).toBe(1);
  });

  it("rechaza dos formaciones con el mismo nombre en el equipo", async () => {
    await expect(
      save(respSonido, null, "Banda completa", [
        { personId: ana, roleId: consola },
      ]),
    ).rejects.toMatchObject({ code: "CU508", message: "Formation exists" });
    expect(await saved()).toBe(1);
  });
});

describe("«Consultar a esta formación» reusa la consulta de disponibilidad", () => {
  const consult = (
    user: number | null,
    formation: string | null,
    dates: string[],
    team = sonido,
  ) =>
    as(
      user,
      `select public.request_availability_from_formation('${team}',${formation ? `'${formation}'` : "null"},array[${dates.map((d) => `'${d}'`).join(",")}]::date[]) r`,
    );
  const formationId = async () => (await list(respSonido)).formations[0].id;

  it("consulta a las personas de la formación y no asigna a nadie", async () => {
    const created = await consult(respSonido, await formationId(), [day]);
    expect(created.rows[0].r).toBe(2);
    expect(await assignments()).toEqual([]);
    const rows = await db.query<{ p: string; r: string }>(
      "select person_id p, role_id r from private.availability_requests order by person_id",
    );
    expect(rows.rows.map((x) => `${x.p}:${x.r}`)).toEqual([
      `${ana}:${consola}`,
      `${beto}:${bateria}`,
    ]);
  });

  it("cada persona ve la consulta con su función marcada", async () => {
    expect(await requests(anaUser)).toEqual([
      { team_id: sonido, d: day, role_name: "Consola", answer: "pending" },
    ]);
    expect(await requests(betoUser)).toEqual([
      { team_id: sonido, d: day, role_name: "Batería", answer: "pending" },
    ]);
  });

  it("quien dice «puedo» queda asignado por el camino de siempre", async () => {
    await as(
      anaUser,
      `select public.respond_availability('${sonido}','${day}','can')`,
    );
    const rows = await assignments();
    // Quien dice «puedo» ya queda confirmado: es la regla de siempre.
    expect(rows).toEqual([{ r: consola, s: "confirmed" }]);
    const position = await db.query<{ r: string }>(
      `select role_id r from public.meeting_required_positions where id = (
        select position_id from public.assignments where meeting_id='${meeting}')`,
    );
    expect(position.rows[0].r).toBe(consola);
  });

  it("una formación de otro equipo no se puede consultar", async () => {
    const own = await as(
      respAlabanza,
      `select public.save_team_formation('${alabanza}',null,'Alabanza','[]'::jsonb) r`,
    );
    const foreign = own.rows[0].r as string;
    await expect(consult(respSonido, foreign, [day])).rejects.toMatchObject(
      forbidden,
    );
    await expect(
      consult(respAlabanza, foreign, [day], alabanza),
    ).rejects.toMatchObject({
      code: "CU507",
      message: "Empty formation",
    });
    expect(await assignments()).toHaveLength(1);
  });

  it("quien ya podía consultar disponibilidad sigue pudiendo (Coordinador)", async () => {
    // La puerta no cambia por las formaciones: es la de la consulta de siempre.
    const created = await consult(coordinator, await formationId(), [day2]);
    expect(created.rows[0].r).toBe(2);
  });

  it.each([
    ["el Responsable de otro equipo", respAlabanza],
    ["un Integrante", integrante],
    ["otra iglesia", otherAdmin],
  ])("%s no puede consultar la formación", async (_name, user) => {
    const before = (
      await db.query("select id from private.availability_requests order by id")
    ).rows;
    await expect(
      consult(user, await formationId(), [day]),
    ).rejects.toMatchObject(forbidden);
    expect(
      (
        await db.query(
          "select id from private.availability_requests order by id",
        )
      ).rows,
    ).toEqual(before);
  });

  it("no consulta fechas pasadas ni sin fechas", async () => {
    const formation = await formationId();
    await expect(
      consult(respSonido, formation, ["2020-01-05"]),
    ).rejects.toMatchObject({ code: "CU107", message: "Invalid dates" });
    await expect(consult(respSonido, formation, [])).rejects.toMatchObject({
      code: "CU107",
      message: "Invalid dates",
    });
  });

  it("la anónima no puede consultar", async () => {
    await expect(
      consult(null, await formationId(), [day]),
    ).rejects.toMatchObject(denied);
  });
});
