import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { actor, createDb, id } from "./support/e20-db";

// Plan 4.3 🔒 · Ensayos unificados con la reunión (DECISIONS 25/11/2026):
// «El Responsable editando las reuniones de su equipo es un cambio de permisos:
// rls-reviewer y tests de que no edita reuniones de otros.»
//
// La regla se prueba en la base, sobre PGlite y con datos ficticios: el editor
// completo (`get/save/publish_editor_snapshot`) abre el ensayo que el equipo de
// la persona posee (`owner_team_id`) y nada más. Las reuniones comunes y la
// participación por `meeting_teams` no dan edición.
const migration = "20261216130000_responsable_edita_ensayo.sql";

const org = id(100);
const otherOrg = id(101);
const luces = id(200);
const sonido = id(201);
const foreignTeam = id(202);
const roleLuces = id(210);

const admin = 1;
const lucesLead = 2; // Responsable de Luces, sin `plan`
const sonidoLead = 3; // Responsable de Sonido
const lucesMember = 4; // Integrante de Luces (sin nivel)
const editor = 5; // plan + read_content + read_people + edit_schedule
const planner = 6; // plan + publish
const otherAdmin = 7;
const everyone = [
  admin,
  lucesLead,
  sonidoLead,
  lucesMember,
  editor,
  planner,
  otherAdmin,
];

const rehearsal = id(300); // ensayo de Luces, en borrador
const rehearsalSonido = id(301); // ensayo de Sonido
const ordinary = id(302); // reunión común donde participa Luces
const foreign = id(303); // ensayo de otra iglesia
const missing = id(304);

const metadata = (title: string) =>
  `'${JSON.stringify({
    title,
    date: "2030-01-07",
    startLocalTime: "19:00",
    timezone: "America/Argentina/Buenos_Aires",
  })}'::jsonb`;

let db: PGlite; // todas las migraciones (después)
let before: PGlite; // sin esta migración (antes)

async function boot(include: boolean) {
  const database = await createDb((file) => include || file !== migration);
  await database.exec(`
insert into public.organizations(id,name,slug) values ('${org}','Iglesia Ficticia','re-a'),('${otherOrg}','Otra','re-b');
insert into auth.users(id) values ${everyone.map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values
  ${everyone
    .filter((n) => n !== otherAdmin)
    .map((n) => `('${org}','${id(n)}','approved')`)
    .join(",")},('${otherOrg}','${id(otherAdmin)}','approved');
insert into public.teams(id,org_id,name,active) values
  ('${luces}','${org}','Luces',true),('${sonido}','${org}','Sonido',true),('${foreignTeam}','${otherOrg}','Ajeno',true);
insert into public.roles(id,org_id,team_id,name) values ('${roleLuces}','${org}','${luces}','Proyector');
insert into public.area_roles(org_id,team_id,user_id,level) values
  ('${org}','${luces}','${id(lucesLead)}','responsible'),
  ('${org}','${sonido}','${id(sonidoLead)}','responsible'),
  ('${org}','${luces}','${id(lucesMember)}','collaborator');
insert into public.permission_grants(org_id,subject_user_id,permission) values
  ('${org}','${id(admin)}','administer'),
  ('${otherOrg}','${id(otherAdmin)}','administer'),
  ('${org}','${id(editor)}','plan'),('${org}','${id(editor)}','read_content'),
  ('${org}','${id(editor)}','read_people'),('${org}','${id(editor)}','edit_schedule'),
  ('${org}','${id(planner)}','plan'),('${org}','${id(planner)}','publish');
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values
  ('${rehearsal}','${org}','Ensayo de Luces','2030-01-07','19:00','${luces}'),
  ('${rehearsalSonido}','${org}','Ensayo de Sonido','2030-01-08','19:00','${sonido}'),
  ('${ordinary}','${org}','Culto ficticio','2030-01-09','10:00',null),
  ('${foreign}','${otherOrg}','Ensayo ajeno','2030-01-10','19:00','${foreignTeam}');
-- La reunión común tiene a Luces como equipo participante (4.1) y un puesto:
-- participar no es poseer.
insert into public.meeting_teams(org_id,meeting_id,team_id) values ('${org}','${ordinary}','${luces}');
insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index)
  values ('${org}','${ordinary}','${luces}','${roleLuces}','required',1);
`);
  return database;
}

const snap = (user: number | null, meeting: string, database = db) =>
  actor(database).as(user, `select public.get_editor_snapshot('${meeting}') r`);
const save = (user: number | null, meeting: string, title: string) =>
  actor(db).as(
    user,
    `select public.save_editor_snapshot('${meeting}', (select version from public.meetings where id='${meeting}'), ${metadata(title)}, '[]'::jsonb) r`,
  );
const publish = (user: number | null, meeting: string, title: string) =>
  actor(db).as(
    user,
    `select public.publish_editor_snapshot('${meeting}', (select version from public.meetings where id='${meeting}'), ${metadata(title)}, '[]'::jsonb) r`,
  );
const meetingIdOf = (snapshot: unknown) =>
  String((snapshot as { meetingId: string }).meetingId);
const canEdit = (user: number | null, meeting: string, database = db) =>
  actor(database)
    .as(user, `select public.can_edit_rehearsal('${meeting}') r`)
    .then(
      (r) => r.rows[0].r,
      (e: Error) => e.message,
    );
const state = async (meeting: string) =>
  (
    await db.query<{
      v: number;
      d: string | null;
      p: string | null;
      s: string;
      o: string | null;
    }>(
      `select version v, draft_revision_id d, published_revision_id p, status s, owner_team_id o from public.meetings where id='${meeting}'`,
    )
  ).rows[0];
const forbidden = { code: "42501", message: "Forbidden" };
const denied = { code: "42501" };

beforeAll(async () => {
  db = await boot(true);
  before = await boot(false);
}, 180000);

afterAll(async () => {
  await db.close();
  await before.close();
});

describe("antes de la migración: el Responsable no editaba con el editor completo", () => {
  // La misma llamada, sobre la base sin esta migración: el permiso es nuevo.
  it("el Responsable de Luces recibía Forbidden en su propio ensayo", async () => {
    await expect(snap(lucesLead, rehearsal, before)).rejects.toMatchObject(
      forbidden,
    );
    await expect(
      actor(before).as(
        lucesLead,
        `select public.save_editor_snapshot('${rehearsal}', (select version from public.meetings where id='${rehearsal}'), ${metadata("Antes de la migración")}, '[]'::jsonb) r`,
      ),
    ).rejects.toMatchObject(forbidden);
  });
});
describe("el Responsable edita el ensayo de su equipo", () => {
  it("lee el borrador, guarda y publica su ensayo", async () => {
    const read = await snap(lucesLead, rehearsal);
    expect(meetingIdOf(read.rows[0].r)).toBe(rehearsal);
    await expect(
      save(lucesLead, rehearsal, "Ensayo de Luces · programa"),
    ).resolves.toBeTruthy();
    const saved = await state(rehearsal);
    expect(saved.d).not.toBeNull();
    expect(saved.p).toBeNull();
    await expect(
      publish(lucesLead, rehearsal, "Ensayo de Luces · publicado"),
    ).resolves.toBeTruthy();
    const published = await state(rehearsal);
    expect(published.s).toBe("published");
    expect(published.p).not.toBeNull();
    // El ensayo sigue siendo del equipo: publicar no lo vuelve una reunión común.
    expect(published.o).toBe(luces);
  });

  it("el Responsable justifica para la fecha de su borrador de ensayo", async () => {
    const person = id(400);
    await db.exec(`
      insert into public.people(id,org_id,first_name,last_name)
        values ('${person}','${org}','Persona','Ficticia');
      insert into public.team_memberships(org_id,team_id,person_id)
        values ('${org}','${luces}','${person}');
      insert into public.permission_grants(org_id,subject_user_id,team_id,permission,source)
        values ('${org}','${id(lucesLead)}','${luces}','assign','area_role');
    `);
    const justify = (meeting: string) =>
      actor(db).as(
        lucesLead,
        `select public.justify_unavailable_assignment_on('${meeting}','${person}','Motivo ficticio','2030-01-11')`,
      );

    await expect(justify(ordinary)).rejects.toMatchObject(forbidden);
    await expect(justify(rehearsal)).resolves.toBeTruthy();
    const reasons = await db.query(
      `select meeting_id, meeting_day::text from private.assignment_unavailability_overrides where person_id = '${person}'`,
    );
    expect(reasons.rows).toEqual([
      { meeting_id: rehearsal, meeting_day: "2030-01-11" },
    ]);
  });

  it("can_edit_rehearsal responde por la reunión, no por la iglesia", async () => {
    expect(await canEdit(lucesLead, rehearsal)).toBe(true);
    expect(await canEdit(lucesLead, rehearsalSonido)).toBe(false);
    expect(await canEdit(lucesLead, ordinary)).toBe(false);
    expect(await canEdit(admin, rehearsalSonido)).toBe(true);
    expect(await canEdit(editor, rehearsal)).toBe(false);
  });
});

describe("el Responsable no edita las reuniones de otros", () => {
  it.each([
    ["el ensayo de otro equipo", rehearsalSonido],
    ["una reunión común donde participa su equipo", ordinary],
    ["el ensayo de otra iglesia", foreign],
    ["una reunión inexistente", missing],
  ])("%s: Forbidden y sin rastro", async (_name, meeting) => {
    const before = await state(meeting);
    for (const attempt of [
      () => snap(lucesLead, meeting),
      () => save(lucesLead, meeting, "Intento ajeno"),
      () => publish(lucesLead, meeting, "Intento ajeno"),
    ])
      await expect(attempt()).rejects.toMatchObject(forbidden);
    expect(await state(meeting)).toEqual(before);
  });

  it("un Integrante del equipo dueño tampoco edita", async () => {
    const before = await state(rehearsalSonido);
    await expect(snap(lucesMember, rehearsalSonido)).rejects.toMatchObject(
      forbidden,
    );
    await expect(
      save(lucesMember, rehearsalSonido, "Intento de Integrante"),
    ).rejects.toMatchObject(forbidden);
    expect(await state(rehearsalSonido)).toEqual(before);
  });

  it("quien planifica sin ser Responsable del equipo no gana la vía nueva", async () => {
    await expect(snap(planner, rehearsal)).rejects.toMatchObject(forbidden);
    expect(await canEdit(planner, rehearsal)).toBe(false);
  });

  it("el anónimo no ejecuta ni consulta", async () => {
    await expect(snap(null, rehearsal)).rejects.toMatchObject(denied);
    expect(await canEdit(null, rehearsal)).toContain("permission denied");
  });
});

describe("quien ya editaba reuniones conserva su permiso", () => {
  it("Administración y el editor de la iglesia siguen leyendo y guardando", async () => {
    for (const user of [admin, editor]) {
      const read = await snap(user, ordinary);
      expect(meetingIdOf(read.rows[0].r)).toBe(ordinary);
      await expect(
        save(user, ordinary, "Culto ficticio · guardado"),
      ).resolves.toBeTruthy();
    }
    expect((await state(ordinary)).d).not.toBeNull();
  });

  it("Administración también edita ensayos ajenos al equipo que responde", async () => {
    await expect(snap(admin, rehearsalSonido)).resolves.toBeTruthy();
    expect(await canEdit(admin, rehearsalSonido)).toBe(true);
  });
});
