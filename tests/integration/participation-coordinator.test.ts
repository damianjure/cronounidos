import { readFileSync, readdirSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { actor, createDb, id } from "./support/e20-db";

const migration = "20261216100000_participation_coordinator_scope.sql";
const users = {
  admin: 1,
  coordinator: 2,
  programMember: 3,
  volunteer: 4,
  responsible: 5,
  pastor: 6,
  otherAdmin: 7,
  planner: 8,
  consulta: 9,
  deletedResponsible: 10,
};
const org = id(100);
const otherOrg = id(101);
const program = id(200);
const managed = id(201);
const led = id(202);
const unmanaged = id(203);
const inactive = id(204);
const blockOnly = id(205);
const draftOnly = id(206);
const foreignTeam = id(207);
const deletedLed = id(208);
const person = id(400);
const archived = id(401);
const foreignPerson = id(402);
const missing = id(999);
const main = { meeting: id(300), org, revision: id(310), status: "published" };
const past = { meeting: id(301), org, revision: id(311), status: "finished" };
const draft = { meeting: id(302), org, revision: id(312), status: "draft" };
const cancelled = {
  meeting: id(303),
  org,
  revision: id(313),
  status: "cancelled",
};
const rehearsal = {
  meeting: id(304),
  org,
  revision: id(314),
  status: "published",
};
const foreign = {
  meeting: id(305),
  org: otherOrg,
  revision: id(315),
  status: "published",
};
const copy = id(316);

async function boot(candidate: boolean) {
  const db = await createDb();
  for (const file of readdirSync("supabase/migrations").sort()) {
    if (candidate || file !== migration) {
      await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
    }
  }
  const primaryUsers = Object.values(users).filter(
    (n) => n !== users.otherAdmin,
  );
  await db.exec(`
insert into public.organizations(id,name,slug) values ('${org}','Ficticia','att-a'),('${otherOrg}','Otra iglesia','att-b');
insert into auth.users(id) values ${Object.values(users)
    .map((n) => `('${id(n)}')`)
    .join(",")};
update public.profiles set approved_at=now();
update public.profiles set display_name='Coordinadora Ficticia' where user_id='${id(users.coordinator)}';
insert into public.memberships(org_id,user_id,status) values
  ${primaryUsers.map((n) => `('${org}','${id(n)}','approved')`).join(",")},
  ('${otherOrg}','${id(users.otherAdmin)}','approved'),('${otherOrg}','${id(users.coordinator)}','approved');
insert into public.teams(id,org_id,name,program_managed,active) values
  ('${program}','${org}','Programa',false,true),('${managed}','${org}','Video',true,true),
  ('${led}','${org}','Luces',true,true),('${unmanaged}','${org}','Sonido de sala',false,true),
  ('${inactive}','${org}','Cámaras',true,false),('${blockOnly}','${org}','Recepción',true,true),
  ('${draftOnly}','${org}','Pantallas',true,true),('${foreignTeam}','${otherOrg}','Fotografía',true,true),
  ('${deletedLed}','${org}','Escenario Chico',true,true);
insert into public.area_roles(org_id,team_id,user_id,level) values
  ('${org}','${program}','${id(users.coordinator)}','responsible'),
  ('${org}','${program}','${id(users.programMember)}','collaborator'),
  ('${org}','${led}','${id(users.responsible)}','responsible'),
  ('${org}','${deletedLed}','${id(users.deletedResponsible)}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission) values
  ('${org}','${id(users.admin)}','administer'),('${otherOrg}','${id(users.otherAdmin)}','administer'),
  ('${org}','${id(users.planner)}','plan'),('${org}','${id(users.consulta)}','read_agenda');
insert into public.pastor_access(org_id,user_id) values ('${org}','${id(users.pastor)}');
insert into public.people(id,org_id,first_name,last_name,active) values
  ('${person}','${org}','Ana','Ficticia',true),('${archived}','${org}','Nora','Ficticia',false),
  ('${foreignPerson}','${otherOrg}','Leo','Ficticio',true);
update public.profiles set person_id='${person}',org_id='${org}' where user_id='${id(users.volunteer)}';
insert into public.team_memberships(org_id,team_id,person_id) values
  ${[managed, led, unmanaged, inactive, blockOnly, draftOnly, deletedLed]
    .map((team) => `('${org}','${team}','${person}')`)
    .join(",")},
  ('${otherOrg}','${foreignTeam}','${foreignPerson}');
`);
  for (const m of [main, past, draft, cancelled, rehearsal, foreign]) {
    await db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values
  ('${m.meeting}','${m.org}','Reunión ficticia','2020-01-01','10:00',${m === rehearsal ? `'${led}'` : "null"});
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
  ('${m.revision}','${m.org}','${m.meeting}',1,'${id(users.admin)}','2020-01-01 13:00Z','Reunión ficticia','2020-01-01','10:00');`);
  }
  await db.exec(`
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
  ('${copy}','${org}','${main.meeting}',2,'${id(users.admin)}','2020-01-01 13:00Z','Cambios sin publicar','2020-01-01','10:00');
insert into public.meeting_blocks(org_id,revision_id,team_id,name,duration_seconds,sort_order) values
  ('${org}','${main.revision}','${blockOnly}','Bienvenida',600,0),
  ('${org}','${copy}','${draftOnly}','Despedida',600,0);
update public.meetings set draft_revision_id='${copy}' where id='${main.meeting}';
update public.meetings set draft_revision_id='${draft.revision}' where id='${draft.meeting}';`);
  for (const m of [main, past, cancelled, rehearsal, foreign]) {
    await db.exec(`
update public.meeting_revisions set published_at=now() where id='${m.revision}';
update public.meetings set status='${m.status}',published_revision_id='${m.revision}' where id='${m.meeting}';`);
  }
  const staffed = [managed, led, unmanaged, inactive, foreignTeam, deletedLed];
  for (const [i, team] of staffed.entries()) {
    const teamOrg = team === foreignTeam ? otherOrg : org;
    const role = id(210 + i);
    const meetings =
      team === foreignTeam
        ? [foreign]
        : team === managed
          ? [main, past, draft, cancelled, rehearsal]
          : [main, draft];
    await db.exec(
      `insert into public.roles(id,org_id,team_id,name) values ('${role}','${teamOrg}','${team}','Función');`,
    );
    for (const [j, { meeting }] of meetings.entries()) {
      const position = id(330 + i * 10 + j);
      await db.exec(`
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values
  ('${position}','${teamOrg}','${meeting}','${team}','${role}','required');
insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values
  ('${teamOrg}','${meeting}','${position}','${team === foreignTeam ? foreignPerson : person}','confirmed');`);
    }
  }
  await db.exec(`
insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,closed_at,version) values
  ('${past.meeting}','${org}','${past.revision}','finished',now()-interval '1 hour',now()-interval '30 minutes',1);`);
  return db;
}

let db: PGlite, base: PGlite;
beforeAll(async () => {
  db = await boot(true);
  base = await boot(false);
});
afterAll(async () => {
  await db?.close();
  await base?.close();
});

const { coordinator, admin, responsible, volunteer } = users;
const subject = (
  team = managed,
  meeting = main.meeting,
  attendee = person,
) => ({
  team,
  meeting,
  attendee,
});
type Subject = ReturnType<typeof subject>;
const readSql = ({ meeting, team }: Subject) =>
  `select public.list_participation('${meeting}','${team}') r`;
const writeSql = (
  { meeting, team, attendee }: Subject,
  state = "partial",
  note = "",
) =>
  `select public.set_participation('${meeting}','${team}','${attendee}','${state}','${note}')`;
const as = (user: number | null, sql: string, database = db) =>
  actor(database).as(user, sql);
const read = async (user: number | null, target = subject(), database = db) =>
  (await as(user, readSql(target), database)).rows[0].r;
const write = (
  user: number | null,
  target = subject(),
  state?: string,
  note?: string,
) => as(user, writeSql(target, state, note));
const denied = { code: "42501", message: "Forbidden" };
const permission = { code: "42501" };
async function refuse(user: number | null, target: Subject) {
  await expect(read(user, target)).rejects.toMatchObject(denied);
  await expect(write(user, target)).rejects.toMatchObject(denied);
}
async function observed(user: number | null, sql: string, database: PGlite) {
  try {
    return (await as(user, sql, database)).rows;
  } catch (error) {
    const { code, message } = error as Error & { code: string };
    return { code, message };
  }
}

it("preserva salidas y errores de todos los accesos existentes frente a la base anterior", async () => {
  const matrix = [
    [admin, subject(led)],
    [admin, subject(managed, cancelled.meeting)],
    [responsible, subject(led)],
    [responsible, subject(led, draft.meeting)],
    [responsible, subject()],
    [coordinator, subject(led)],
    [coordinator, subject(program)],
    [users.planner, subject()],
    [users.programMember, subject()],
    [volunteer, subject()],
    [users.pastor, subject()],
    [users.consulta, subject()],
    [null, subject()],
    [users.otherAdmin, subject(foreignTeam, foreign.meeting, foreignPerson)],
  ] as const;
  for (const [user, target] of matrix) {
    expect(await observed(user, readSql(target), db)).toEqual(
      await observed(user, readSql(target), base),
    );
  }
  for (const [user, target] of matrix) {
    expect(await observed(user, writeSql(target, "worked"), db)).toEqual(
      await observed(user, writeSql(target, "worked"), base),
    );
  }
  // Ambos actores mantienen su acceso; las escrituras vigentes se comprueban
  // por la lectura pública, sin comparar fechas generadas en bases distintas.
  expect(await read(admin, subject(led))).toMatchObject([
    {
      personId: person,
      state: "worked",
      effective: "worked",
      history: [{ to: "worked" }],
    },
  ]);
  expect(await read(responsible, subject(led, draft.meeting))).toMatchObject([
    { state: "worked", history: [{ to: "worked" }] },
  ]);
  for (const user of [
    users.planner,
    users.programMember,
    volunteer,
    users.pastor,
    users.consulta,
  ]) {
    await refuse(user, subject());
  }
  await expect(read(null)).rejects.toMatchObject(permission);
  await expect(write(null)).rejects.toMatchObject(permission);
});

it("lee y corrige el equipo sin Responsable, con nota, fecha y autor reales e historial idempotente", async () => {
  await expect(read(coordinator, subject(), base)).rejects.toMatchObject(
    denied,
  );
  expect(await read(coordinator)).toEqual(await read(admin));
  await write(coordinator, subject(), "partial", ` ${"n".repeat(200)} `);
  const saved = await read(coordinator);
  expect(saved).toMatchObject([
    {
      personId: person,
      name: "Ana Ficticia",
      state: "partial",
      effective: "partial",
      note: "n".repeat(200),
      setAt: expect.any(String),
      setBy: "Coordinadora Ficticia",
      history: [
        {
          at: expect.any(String),
          from: null,
          to: "partial",
          note: "n".repeat(200),
          by: "Coordinadora Ficticia",
        },
      ],
    },
  ]);
  await write(coordinator, subject(), "partial", "n".repeat(200));
  expect(await read(admin)).toEqual(saved);
});

it("solo equipos gestionados y activos con puestos o bloques visibles de la reunión", async () => {
  await expect(read(coordinator, subject(blockOnly))).resolves.toEqual([]);
  await write(coordinator, subject(blockOnly), "worked");
  expect(await read(coordinator, subject(blockOnly))).toMatchObject([
    { personId: person, state: "worked" },
  ]);
  for (const team of [unmanaged, inactive, draftOnly]) {
    const target = subject(team);
    const before = await read(admin, target);
    await refuse(coordinator, target);
    expect(await read(admin, target)).toEqual(before);
  }
});

it("un Responsable habilitado sin persona vinculada bloquea igual que un equipo sin permiso", async () => {
  const target = subject(led);
  const before = await read(admin, target);
  await refuse(coordinator, target);
  await refuse(coordinator, subject(unmanaged));
  expect(await read(admin, target)).toEqual(before);
});

const leadRole = `org_id='${org}' and team_id='${led}' and user_id='${id(responsible)}'`;
const leadMembership = `org_id='${org}' and user_id='${id(responsible)}'`;
it.each([
  [
    "cargo retirado",
    `delete from public.area_roles where ${leadRole}`,
    `insert into public.area_roles(org_id,team_id,user_id,level) values ('${org}','${led}','${id(responsible)}','responsible')`,
  ],
  [
    "cuenta suspendida",
    `update public.memberships set status='suspended' where ${leadMembership}`,
    `update public.memberships set status='approved' where ${leadMembership}`,
  ],
  [
    "persona archivada",
    `update public.profiles set org_id='${org}',person_id='${archived}' where user_id='${id(responsible)}'`,
    `update public.profiles set org_id=null,person_id=null where user_id='${id(responsible)}'`,
  ],
])("el equipo vuelve a Coordinación: %s", async (label, disable, restore) => {
  const target = subject(led);
  await refuse(coordinator, target);
  await db.exec(disable);
  try {
    expect(await read(coordinator, target)).toEqual(await read(admin, target));
    await write(coordinator, target, "partial", label);
    expect(await read(coordinator, target)).toMatchObject([
      { state: "partial", note: label, setBy: "Coordinadora Ficticia" },
    ]);
  } finally {
    await db.exec(restore);
  }
  await refuse(coordinator, target);
});

it("si se elimina la cuenta de su Responsable, el equipo vuelve a Coordinación", async () => {
  const target = subject(deletedLed);
  await refuse(coordinator, target);
  await db.exec(
    `update public.memberships set status='deleted' where org_id='${org}' and user_id='${id(users.deletedResponsible)}'`,
  );
  expect(await read(coordinator, target)).toEqual(await read(admin, target));
  await write(coordinator, target, "worked");
  expect(await read(coordinator, target)).toMatchObject([
    { state: "worked", setBy: "Coordinadora Ficticia" },
  ]);
});

it("cancelada y borrador sin publicar se rechazan sin cambiar las filas de Administración", async () => {
  for (const { meeting } of [cancelled, draft]) {
    const target = subject(managed, meeting);
    const before = await read(admin, target);
    await refuse(coordinator, target);
    expect(await read(admin, target)).toEqual(before);
  }
});

it("ni otra iglesia ni sus identificadores mezclados se distinguen de los inexistentes", async () => {
  const foreignTarget = subject(foreignTeam, foreign.meeting, foreignPerson);
  const before = await read(users.otherAdmin, foreignTarget);
  for (const target of [
    foreignTarget,
    subject(managed, foreign.meeting),
    subject(foreignTeam),
    subject(missing),
    subject(managed, missing),
  ]) {
    await refuse(coordinator, target);
  }
  expect(await read(users.otherAdmin, foreignTarget)).toEqual(before);
});

it("conserva rehearsal_ok: el mismo equipo elegible solo se abre al entrar en la audiencia del ensayo", async () => {
  const target = subject(managed, rehearsal.meeting);
  const before = await read(admin, target);
  await refuse(coordinator, target);
  expect(await read(admin, target)).toEqual(before);
  await db.exec(
    `insert into public.area_roles(org_id,team_id,user_id,level) values ('${org}','${led}','${id(coordinator)}','collaborator')`,
  );
  try {
    expect(await read(coordinator, target)).toEqual(before);
    await write(coordinator, target, "worked");
    expect(await read(coordinator, target)).toMatchObject([
      { state: "worked", setBy: "Coordinadora Ficticia" },
    ]);
  } finally {
    await db.exec(
      `delete from public.area_roles where org_id='${org}' and team_id='${led}' and user_id='${id(coordinator)}'`,
    );
  }
  await refuse(coordinator, target);
});

it("en una reunión finalizada de hace años, conserva feedback y rechaza cambios fuera de asistencia", async () => {
  const target = subject(managed, past.meeting);
  const requests = async () =>
    (await as(volunteer, `select public.my_feedback_requests('${org}') r`))
      .rows[0].r;
  const feedback = await requests();
  expect(feedback).toMatchObject([{ meetingId: past.meeting }]);
  await write(coordinator, target, "partial", "Llegó después");
  expect(await requests()).toEqual(feedback);
  const attendance = await read(admin, target);
  for (const [state, note] of [
    ["confirmed", ""],
    ["worked", "n".repeat(201)],
  ]) {
    await expect(write(coordinator, target, state, note)).rejects.toMatchObject(
      {
        code: "P0001",
        message: "Invalid participation",
      },
    );
  }
  for (const attendee of [foreignPerson, missing]) {
    await expect(
      write(coordinator, { ...target, attendee }),
    ).rejects.toMatchObject({ code: "P0001", message: "Invalid person" });
  }
  await expect(
    as(
      coordinator,
      writeSql(target).slice(0, -1) + `,p_set_by=>'${id(admin)}')`,
    ),
  ).rejects.toMatchObject({ code: "42883" });
  await expect(
    as(coordinator, "update private.participation_records set set_by=null"),
  ).rejects.toMatchObject(permission);
  expect(await read(admin, target)).toEqual(attendance);
  expect(await requests()).toEqual(feedback);
  await write(coordinator, target, "not_worked");
  expect(await read(admin, target)).toMatchObject([
    { state: "not_worked", history: [{ to: "partial" }, { to: "not_worked" }] },
  ]);
  expect(await requests()).toEqual([]);
  await write(coordinator, target, "worked");
  expect(await requests()).toEqual(feedback);
});
