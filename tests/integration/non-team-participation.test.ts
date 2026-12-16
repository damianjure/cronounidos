import { readFileSync, readdirSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { actor, createDb, id } from "./support/e20-db";

const migration = "20261216110000_non_team_participation.sql";
const org = id(100);
const otherOrg = id(101);
const program = id(200);
const owner = id(201);
const managed = id(202);
const ana = id(400);
const referent = id(401);
const otherPerson = id(402);
const choir = id(500);
const missing = id(999);
const admin = 1;
const coordinator = 2;
const programMember = 3;
const volunteer = 4;
const pastor = 5;
const consulta = 6;
const otherAdmin = 7;
const lead = 8;
const singer = 9;
const planner = 10;
const meeting = id(300);
const finished = id(301);
const cancelled = id(302);
const draft = id(303);
const rehearsal = id(304);
const otherMeeting = id(305);
const removal = id(306);

const block = (n: number) => ({
  revision: id(600 + n),
  id: id(620 + n),
  key: id(640 + n),
  person: id(660 + n),
  group: id(680 + n),
  guest: id(700 + n),
});
const published = block(1);
const inDraft = block(2);
const newPublication = block(3);
const frozen = block(4);
const inCancelled = block(5);
const unpublished = block(6);
const privateBlock = block(7);
const outside = block(8);
const removable = block(9);

async function boot(candidate: boolean) {
  const db = await createDb();
  for (const file of readdirSync("supabase/migrations").sort()) {
    if (candidate || file !== migration) {
      await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
    }
  }
  const primary = [
    admin,
    coordinator,
    programMember,
    volunteer,
    pastor,
    consulta,
    lead,
    singer,
    planner,
  ];
  await db.exec(`
insert into public.organizations(id,name,slug) values ('${org}','Iglesia Ficticia','nt-a'),('${otherOrg}','Otra','nt-b');
insert into auth.users(id) values ${[...primary, otherAdmin].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
update public.profiles set display_name='Coordinadora Ficticia' where user_id='${id(coordinator)}';
update public.profiles set display_name='Administradora Ficticia' where user_id='${id(admin)}';
insert into public.memberships(org_id,user_id,status) values
  ${primary.map((n) => `('${org}','${id(n)}','approved')`).join(",")},
  ('${otherOrg}','${id(otherAdmin)}','approved'),('${otherOrg}','${id(coordinator)}','approved');
insert into public.teams(id,org_id,name,program_managed) values
  ('${program}','${org}','Programa',false),('${owner}','${org}','Luces',false),('${managed}','${org}','Video',true);
insert into public.area_roles(org_id,team_id,user_id,level) values
  ('${org}','${program}','${id(coordinator)}','responsible'),
  ('${org}','${program}','${id(programMember)}','collaborator'),
  ('${org}','${owner}','${id(lead)}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission) values
  ('${org}','${id(admin)}','administer'),('${otherOrg}','${id(otherAdmin)}','administer'),
  ('${org}','${id(consulta)}','read_agenda'),('${org}','${id(planner)}','plan');
insert into public.pastor_access(org_id,user_id) values ('${org}','${id(pastor)}');
insert into public.people(id,org_id,first_name,last_name) values
  ('${ana}','${org}','Ana','Ficticia'),('${referent}','${org}','Rita','Ficticia'),('${otherPerson}','${otherOrg}','Otra','Persona');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(volunteer)}';
update public.profiles set person_id='${referent}',org_id='${org}' where user_id='${id(singer)}';
insert into public.team_memberships(org_id,team_id,person_id) values ('${org}','${owner}','${ana}'),('${org}','${managed}','${ana}');
insert into public.meeting_groups(id,org_id,name,referent_person_id) values ('${choir}','${org}','Coro Ficticio','${referent}');`);
  const meetings = [
    {
      id: meeting,
      status: "published",
      active: published,
      revisions: [published, inDraft],
    },
    {
      id: finished,
      status: "finished",
      active: newPublication,
      revisions: [frozen, newPublication],
    },
    {
      id: cancelled,
      status: "cancelled",
      active: inCancelled,
      revisions: [inCancelled],
    },
    { id: draft, status: "draft", active: null, revisions: [unpublished] },
    {
      id: rehearsal,
      status: "published",
      active: privateBlock,
      revisions: [privateBlock],
    },
    {
      id: otherMeeting,
      status: "published",
      active: outside,
      revisions: [outside],
    },
    {
      id: removal,
      status: "published",
      active: removable,
      revisions: [removable],
    },
  ];
  for (const m of meetings) {
    const tenant = m.id === otherMeeting ? otherOrg : org;
    await db.exec(`insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values
      ('${m.id}','${tenant}','Culto ficticio','2020-01-01','10:00',${m.id === rehearsal ? `'${owner}'` : "null"});`);
    for (const [i, b] of m.revisions.entries()) {
      await db.exec(`
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
  ('${b.revision}','${tenant}','${m.id}',${i + 1},'${id(admin)}','2020-01-01 13:00Z','Culto ficticio','2020-01-01','10:00');
insert into public.meeting_blocks(id,org_id,revision_id,team_id,client_key,sort_order,name,duration_seconds) values
  ('${b.id}','${tenant}','${b.revision}',${b === published ? `'${managed}'` : "null"},'${b.key}',0,'Actividad',600);
insert into public.block_guests(id,org_id,block_id,name,role) values ('${b.guest}','${tenant}','${b.id}','Rita Ficticia','Invitada');
insert into public.block_participants(id,org_id,meeting_id,block_key,person_id,function,status) values
  ('${b.person}','${tenant}','${m.id}','${b.key}','${tenant === org ? ana : otherPerson}','Oración','${b === frozen ? "unavailable" : "confirmed"}');`);
      if (tenant === org) {
        await db.exec(`insert into public.block_participants(id,org_id,meeting_id,block_key,group_id,status) values
          ('${b.group}','${org}','${m.id}','${b.key}','${choir}','confirmed');`);
      }
    }
    if (m.active) {
      await db.exec(`
update public.meeting_revisions set published_at=now() where id='${m.active.revision}';
update public.meetings set status='${m.status}',published_revision_id='${m.active.revision}' where id='${m.id}';`);
    }
  }
  await db.exec(`
update public.meeting_revisions set published_at=now() where id='${frozen.revision}';
update public.meetings set draft_revision_id='${inDraft.revision}' where id='${meeting}';
update public.meetings set draft_revision_id='${unpublished.revision}' where id='${draft}';
insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,closed_at,version) values
  ('${finished}','${org}','${frozen.revision}','finished',now()-interval '1 hour',now()-interval '30 minutes',1);`);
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

const as = (user: number | null, sql: string, database = db) =>
  actor(database).as(user, sql);
const rpc = async (user: number | null, sql: string) =>
  (await as(user, sql)).rows[0].r;
const list = (user: number | null, m = meeting) =>
  rpc(user, `select public.list_non_team_participation('${m}') r`);
const set = (
  user: number | null,
  m: string,
  kind: string,
  target: string,
  state = "worked",
  note = "",
) =>
  as(
    user,
    `select public.set_non_team_participation('${m}','${kind}','${target}','${state}','${note}')`,
  );
const errors = {
  forbidden: { code: "42501", message: "Forbidden" },
  invalid: { code: "P0001", message: "Invalid participation" },
  denied: { code: "42501" },
};
const attendance = (
  id: string,
  blockKey: string,
  kind: string,
  name: string,
  effective = "worked",
) => ({
  id,
  blockKey,
  kind,
  name,
  state: null,
  effective,
  note: null,
  setBy: null,
  setAt: null,
  history: [],
});
const targets = (b: ReturnType<typeof block>) =>
  [
    ["participant", b.person],
    ["participant", b.group],
    ["guest", b.guest],
  ] as const;

it("el alcance y la escritura por equipos conservan el resultado de la base anterior", async () => {
  const read = `select public.list_participation('${meeting}','${managed}') r`;
  const write = `select public.set_participation('${meeting}','${managed}','${ana}','worked')`;
  expect((await as(coordinator, read)).rows).toEqual(
    (await as(coordinator, read, base)).rows,
  );
  await expect(as(programMember, read, base)).rejects.toMatchObject(
    errors.forbidden,
  );
  await expect(as(programMember, read)).rejects.toMatchObject(errors.forbidden);
  expect((await as(coordinator, write)).rows).toEqual(
    (await as(coordinator, write, base)).rows,
  );
  for (const database of [base, db]) {
    expect((await as(coordinator, read, database)).rows[0].r).toMatchObject([
      {
        personId: ana,
        state: "worked",
        setBy: "Coordinadora Ficticia",
        history: [{ from: null, to: "worked" }],
      },
    ]);
  }
});

it("Coordinación registra persona, grupo e invitada sin tocar inscripciones, confirmaciones ni invitados publicados", async () => {
  const enrollment = `select public.list_meeting_participants('${meeting}') r`;
  const guest = `select name,role,sort_order from public.block_guests where id='${published.guest}'`;
  const beforePeople = await rpc(admin, enrollment);
  const beforeGuest = (await as(admin, guest)).rows;
  const initial = {
    participants: [
      attendance(published.person, published.key, "person", "Ana Ficticia"),
      attendance(published.group, published.key, "group", "Coro Ficticio"),
    ],
    guests: [
      attendance(
        published.guest,
        published.key,
        "guest",
        "Rita Ficticia",
        "unconfirmed",
      ),
    ],
  };
  expect(await list(coordinator)).toEqual(initial);
  await set(coordinator, meeting, "participant", published.person, "worked");
  await set(coordinator, meeting, "participant", published.group, "partial");
  await set(coordinator, meeting, "guest", published.guest, "not_worked");
  const saved = await list(coordinator);
  expect(saved).toMatchObject({
    participants: [
      { id: published.person, state: "worked" },
      { id: published.group, state: "partial" },
    ],
    guests: [{ id: published.guest, state: "not_worked" }],
  });
  expect(await list(admin)).toEqual(saved);
  expect(await rpc(admin, enrollment)).toEqual(beforePeople);
  expect((await as(admin, guest)).rows).toEqual(beforeGuest);
});

it("Administración guarda correcciones; manda la última y el historial conserva autor, fecha y notas", async () => {
  const target = removable.person;
  await set(
    coordinator,
    removal,
    "participant",
    target,
    "partial",
    "  Llegó tarde  ",
  );
  await set(
    admin,
    removal,
    "participant",
    target,
    "not_worked",
    "n".repeat(200),
  );
  const saved = await list(admin, removal);
  expect(saved).toMatchObject({
    participants: [
      {
        id: target,
        state: "not_worked",
        effective: "not_worked",
        note: "n".repeat(200),
        setBy: "Administradora Ficticia",
        setAt: expect.any(String),
        history: [
          {
            from: null,
            to: "partial",
            note: "Llegó tarde",
            by: "Coordinadora Ficticia",
            at: expect.any(String),
          },
          {
            from: "partial",
            to: "not_worked",
            note: "n".repeat(200),
            by: "Administradora Ficticia",
            at: expect.any(String),
          },
        ],
      },
      { id: removable.group, state: null },
    ],
  });
  await set(
    admin,
    removal,
    "participant",
    target,
    "not_worked",
    "n".repeat(200),
  );
  await expect(
    set(
      coordinator,
      removal,
      "participant",
      target,
      "partial",
      "n".repeat(201),
    ),
  ).rejects.toMatchObject(errors.invalid);
  await expect(
    set(coordinator, removal, "participant", target, "confirmed"),
  ).rejects.toMatchObject(errors.invalid);
  expect(await list(coordinator, removal)).toEqual(saved);
});

it("no mezcla otras iglesias, otras reuniones, borradores ni tipos de objetivo", async () => {
  const before = await list(admin);
  for (const [kind, target] of [
    ...targets(inDraft),
    ...targets(outside),
    ...targets(removable),
    ["guest", published.person],
    ["participant", missing],
    ["guest", missing],
  ] as const) {
    await expect(set(coordinator, meeting, kind, target)).rejects.toMatchObject(
      errors.forbidden,
    );
  }
  for (const m of [otherMeeting, missing]) {
    await expect(list(coordinator, m)).rejects.toMatchObject(errors.forbidden);
    await expect(
      set(coordinator, m, "guest", outside.guest),
    ).rejects.toMatchObject(errors.forbidden);
  }
  expect(await list(admin)).toEqual(before);
  expect(await list(otherAdmin, otherMeeting)).toMatchObject({
    guests: [{ id: outside.guest, state: null }],
  });
});

it("una revisión congelada distinta de la publicada decide quién aparece y a quién se puede corregir", async () => {
  const before = await list(coordinator, finished);
  expect(before).toEqual({
    participants: [
      attendance(
        frozen.person,
        frozen.key,
        "person",
        "Ana Ficticia",
        "unconfirmed",
      ),
      attendance(frozen.group, frozen.key, "group", "Coro Ficticio"),
    ],
    guests: [
      attendance(
        frozen.guest,
        frozen.key,
        "guest",
        "Rita Ficticia",
        "unconfirmed",
      ),
    ],
  });
  for (const [kind, target] of targets(newPublication)) {
    await expect(
      set(coordinator, finished, kind, target),
    ).rejects.toMatchObject(errors.forbidden);
  }
  expect(await list(admin, finished)).toEqual(before);
});

it("ni Coordinación ni Administración pueden registrar un borrador, una cancelada o un ensayo ajeno al cargo", async () => {
  for (const user of [admin, coordinator]) {
    for (const [m, b] of [
      [draft, unpublished],
      [cancelled, inCancelled],
    ] as const) {
      await expect(list(user, m)).rejects.toMatchObject(errors.forbidden);
      await expect(set(user, m, "participant", b.person)).rejects.toMatchObject(
        errors.forbidden,
      );
    }
  }
  const before = await list(admin, rehearsal);
  await expect(list(coordinator, rehearsal)).rejects.toMatchObject(
    errors.forbidden,
  );
  await expect(
    set(coordinator, rehearsal, "guest", privateBlock.guest),
  ).rejects.toMatchObject(errors.forbidden);
  expect(await list(admin, rehearsal)).toEqual(before);
  await db.exec(
    `insert into public.area_roles(org_id,team_id,user_id,level) values ('${org}','${owner}','${id(coordinator)}','collaborator');`,
  );
  try {
    expect(await list(coordinator, rehearsal)).toEqual(before);
    await set(coordinator, rehearsal, "guest", privateBlock.guest);
    expect(await list(admin, rehearsal)).toMatchObject({
      guests: [{ id: privateBlock.guest, state: "worked" }],
    });
  } finally {
    await db.exec(
      `delete from public.area_roles where org_id='${org}' and team_id='${owner}' and user_id='${id(coordinator)}';`,
    );
  }
});

it("no amplía otros roles ni permite acceso directo a los eventos", async () => {
  const before = await list(admin);
  for (const user of [
    programMember,
    volunteer,
    pastor,
    consulta,
    lead,
    planner,
    null,
  ]) {
    const error = user === null ? errors.denied : errors.forbidden;
    await expect(list(user)).rejects.toMatchObject(error);
    await expect(
      set(user, meeting, "participant", published.person),
    ).rejects.toMatchObject(error);
  }
  for (const user of [coordinator, admin, null]) {
    await expect(
      as(user, "select * from private.non_team_participation_events"),
    ).rejects.toMatchObject(errors.denied);
    await expect(
      as(
        user,
        `insert into private.non_team_participation_events(org_id,meeting_id,target_kind,target_id,state,actor_user_id) values ('${org}','${meeting}','guest','${published.guest}','worked','${id(admin)}')`,
      ),
    ).rejects.toMatchObject(errors.denied);
  }
  expect(await list(admin)).toEqual(before);
});

it("eliminar un origen no borra el historial ni deja el objetivo disponible para nuevas correcciones", async () => {
  await set(
    coordinator,
    removal,
    "participant",
    removable.group,
    "partial",
    "Coro incompleto",
  );
  await set(coordinator, removal, "guest", removable.guest, "worked");
  const before = await list(admin, removal);
  await as(
    admin,
    `select public.remove_block_participant('${removable.group}',1)`,
  );
  // Solo el fixture simula mantenimiento de una revisión publicada: la API
  // normal sigue congelando block_guests (one-time-guests.test.ts).
  await db.exec(`alter table public.block_guests disable trigger freeze_content;
    delete from public.block_guests where id='${removable.guest}';
    alter table public.block_guests enable trigger freeze_content;`);
  expect(await list(admin, removal)).toMatchObject({
    participants: [{ id: removable.person }],
    guests: [],
  });
  await expect(
    set(coordinator, removal, "participant", removable.group),
  ).rejects.toMatchObject(errors.forbidden);
  await expect(
    set(coordinator, removal, "guest", removable.guest),
  ).rejects.toMatchObject(errors.forbidden);
  // Restaurar el mismo identificador permite comprobar el historial por la RPC
  // pública, sin darle a ningún cliente acceso a las filas históricas privadas.
  await db.exec(`
insert into public.block_participants(id,org_id,meeting_id,block_key,group_id,status) values
  ('${removable.group}','${org}','${removal}','${removable.key}','${choir}','confirmed');
alter table public.block_guests disable trigger freeze_content;
insert into public.block_guests(id,org_id,block_id,name,role) values ('${removable.guest}','${org}','${removable.id}','Rita Ficticia','Invitada');
alter table public.block_guests enable trigger freeze_content;`);
  expect(await list(admin, removal)).toEqual(before);
});

it("solo una persona identificada afecta al feedback; cuentan los últimos estados de equipo y participante", async () => {
  const requests = (user: number) =>
    rpc(user, `select public.my_feedback_requests('${org}') r`);
  expect(await requests(volunteer)).toEqual([]);
  expect(await requests(singer)).toEqual([]);
  await set(coordinator, finished, "participant", frozen.group, "worked");
  await set(coordinator, finished, "guest", frozen.guest, "partial");
  expect(await requests(volunteer)).toEqual([]);
  expect(await requests(singer)).toEqual([]);
  await set(coordinator, finished, "participant", frozen.person, "partial");
  const issued = await requests(volunteer);
  expect(issued).toMatchObject([{ meetingId: finished }]);
  const team = (state: string) =>
    as(
      lead,
      `select public.set_participation('${finished}','${owner}','${ana}','${state}')`,
    );
  await team("worked");
  await set(coordinator, finished, "participant", frozen.person, "not_worked");
  expect(await requests(volunteer)).toEqual(issued);
  await team("not_worked");
  expect(await requests(volunteer)).toEqual([]);
  await set(coordinator, finished, "participant", frozen.person, "worked");
  expect(await requests(volunteer)).toEqual(issued);
  expect(await requests(singer)).toEqual([]);
});
