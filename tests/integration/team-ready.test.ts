import { readFileSync, readdirSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { actor, createDb, id } from "./support/e20-db";

// Plan 6.1 🔒 (DECISIONS 25/11/2026, «Equipo listo»): el Responsable marca su
// equipo listo para una reunión, al Coordinador le llega el aviso y Puestos
// muestra «Listo», «Armando · n de m» o «Sin empezar». Se guarda solo la marca;
// el estado se deriva en cada lectura, así una baja posterior vuelve a
// «Armando» sin escribir nada. Datos ficticios sobre PGlite.
const org = id(100);
const otherOrg = id(101);
const sonido = id(200);
const alabanza = id(201);
const consola = id(210);
const voz = id(212);
const ana = id(400);
const meeting = id(300);
const finished = id(301);
const cancelled = id(302);
const draft = id(303);
const later = id(304);
// Fechas relativas: la pantalla del Responsable lista días por venir.
let day: string;
let laterDay: string;
let draftDay: string;

const admin = 1;
const coordinator = 2;
const respSonido = 3;
const respAlabanza = 4;
const integrante = 5;
const otherAdmin = 6;
const anaUser = 7;
const everyone = [
  admin,
  coordinator,
  respSonido,
  respAlabanza,
  integrante,
  otherAdmin,
  anaUser,
];

let db: PGlite;

async function boot() {
  const database = await createDb();
  const upcoming = await database.query<{ d: string; e: string; f: string }>(
    "select (current_date + 10)::text d, (current_date + 17)::text e, (current_date + 11)::text f",
  );
  ({ d: day, e: laterDay, f: draftDay } = upcoming.rows[0]);
  for (const file of readdirSync("supabase/migrations").sort()) {
    await database.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  const local = everyone.filter((n) => n !== otherAdmin);
  await database.exec(`
insert into public.organizations(id,name,slug) values ('${org}','Iglesia Ficticia','tr-a'),('${otherOrg}','Otra','tr-b');
insert into auth.users(id) values ${everyone.map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values
  ${local.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(otherAdmin)}','approved');
insert into public.teams(id,org_id,name) values
  ('${sonido}','${org}','Sonido'),('${alabanza}','${org}','Alabanza');
insert into public.roles(id,org_id,team_id,name) values
  ('${consola}','${org}','${sonido}','Consola'),('${voz}','${org}','${alabanza}','Voz');
insert into public.people(id,org_id,first_name,last_name) values ('${ana}','${org}','Ana','Ficticia');
insert into public.team_memberships(org_id,team_id,person_id) values ('${org}','${sonido}','${ana}');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(anaUser)}';
insert into public.area_roles(org_id,team_id,user_id,level) values
  ('${org}','${sonido}','${id(respSonido)}','responsible'),
  ('${org}','${alabanza}','${id(respAlabanza)}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
  ('${org}','${id(admin)}','administer',null),
  ('${otherOrg}','${id(otherAdmin)}','administer',null),
  ('${org}','${id(coordinator)}','plan',null),
  ('${org}','${id(coordinator)}','read_agenda',null),
  ('${org}','${id(respSonido)}','assign','${sonido}'),
  ('${org}','${id(respSonido)}','read_people','${sonido}'),
  ('${org}','${id(respSonido)}','read_agenda',null),
  ('${org}','${id(respAlabanza)}','assign','${alabanza}'),
  ('${org}','${id(respAlabanza)}','read_people','${alabanza}'),
  ('${org}','${id(respAlabanza)}','read_agenda',null),
  ('${org}','${id(integrante)}','read_agenda',null),
  ('${org}','${id(anaUser)}','read_agenda',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values
  ('${meeting}','${org}','Culto ficticio','${day}','10:00'),
  ('${finished}','${org}','Culto cerrado','${day}','19:00'),
  ('${cancelled}','${org}','Culto cancelado','${day}','21:00'),
  ('${draft}','${org}','Borrador ficticio','${draftDay}','10:00'),
  ('${later}','${org}','Culto siguiente','${laterDay}','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values
  ('${id(500)}','${org}','${meeting}',1,'${id(admin)}','${day} 13:00Z','Culto ficticio','${day}','10:00',now()),
  ('${id(501)}','${org}','${finished}',1,'${id(admin)}','${day} 22:00Z','Culto cerrado','${day}','19:00',now()),
  ('${id(502)}','${org}','${cancelled}',1,'${id(admin)}','${day} 23:00Z','Culto cancelado','${day}','21:00',now()),
  ('${id(503)}','${org}','${later}',1,'${id(admin)}','${laterDay} 13:00Z','Culto siguiente','${laterDay}','10:00',now());
update public.meetings set status='published',published_revision_id='${id(500)}' where id='${meeting}';
update public.meetings set status='finished',published_revision_id='${id(501)}' where id='${finished}';
update public.meetings set status='cancelled',published_revision_id='${id(502)}' where id='${cancelled}';
update public.meetings set status='published',published_revision_id='${id(503)}' where id='${later}';
insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index) values
  ('${org}','${meeting}','${sonido}','${consola}','required',1),
  ('${org}','${meeting}','${sonido}','${consola}','required',2),
  ('${org}','${meeting}','${alabanza}','${voz}','required',1),
  ('${org}','${later}','${sonido}','${consola}','required',1),
  ('${org}','${finished}','${sonido}','${consola}','required',1);
`);
  return database;
}

const as = (user: number | null, sql: string) => actor(db).as(user, sql);
const forbidden = { code: "42501", message: "Forbidden" };
const denied = { code: "42501" };

type Row = {
  teamId: string;
  name: string;
  state: string;
  confirmed: number;
  required: number;
};
const board = async (user: number, target = meeting) =>
  (await as(user, `select public.team_ready_board('${target}') r`)).rows[0]
    .r as Row[];
const rowOf = async (user: number, team = sonido, target = meeting) =>
  (await board(user, target)).find((x) => x.teamId === team) ?? null;
const mark = (user: number | null, team = sonido, target = meeting) =>
  as(user, `select public.mark_team_ready('${target}','${team}') r`);
const marks = async () =>
  (
    await db.query<{ t: string }>(
      "select team_id t from private.team_ready_marks",
    )
  ).rows.map((x) => x.t);
const notices = async (user: number) =>
  (
    await db.query<{ p: Record<string, string> }>(
      `select payload_json p from public.assignment_notifications where user_id='${id(user)}' and kind='team_ready' order by created_at`,
    )
  ).rows.map((x) => x.p);
const meetingsOf = async (user: number, team = sonido) =>
  (await as(user, `select public.team_ready_meetings('${team}') r`)).rows[0]
    .r as { meetingId: string; date: string; state: string }[];
const assign = async (status: string) =>
  (
    await db.query<{ id: string }>(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id,status)
       select '${org}','${meeting}',p.id,'${ana}','${sonido}','${consola}','${status}'
       from public.meeting_required_positions p
       where p.meeting_id='${meeting}' and p.team_id='${sonido}' and p.quantity_index=1
       returning id`,
    )
  ).rows[0].id;
const answer = (user: number, assignment: string, status: string) =>
  as(
    user,
    `select public.respond_assignments('${meeting}','${ana}','${status}',
      '[{"id":"${assignment}","status":"pending","respondedAt":null}]'::jsonb,'Me enfermé')`,
  );

beforeAll(async () => {
  db = await boot();
});
afterAll(async () => {
  await db?.close();
});

describe("estado que muestra Puestos", () => {
  it("sin marca ni asignaciones queda «Sin empezar»", async () => {
    expect(await rowOf(coordinator)).toEqual({
      teamId: sonido,
      name: "Sonido",
      state: "none",
      confirmed: 0,
      required: 2,
    });
  });

  it("con gente convocada queda «Armando · n de m»", async () => {
    await assign("pending");
    expect(await rowOf(coordinator)).toMatchObject({
      state: "building",
      confirmed: 0,
      required: 2,
    });
    await db.exec(
      `update public.assignments set status='confirmed',responded_at=now() where meeting_id='${meeting}'`,
    );
    expect(await rowOf(coordinator)).toMatchObject({
      state: "building",
      confirmed: 1,
      required: 2,
    });
  });
});

describe("el Responsable marca su equipo listo", () => {
  it("marca, queda «Listo» y se guarda la marca", async () => {
    const result = (await mark(respSonido)).rows[0].r as { state: string };
    expect(result.state).toBe("ready");
    expect(await rowOf(coordinator)).toMatchObject({ state: "ready" });
    expect(await marks()).toEqual([sonido]);
    const saved = await db.query<{ by: string }>(
      "select marked_by by from private.team_ready_marks",
    );
    expect(saved.rows[0].by).toBe(id(respSonido));
  });

  it("al Coordinador le llega el aviso con el equipo y la reunión", async () => {
    expect(await notices(coordinator)).toEqual([
      {
        title: "Culto ficticio",
        date: day,
        time: "10:00",
        team: "Sonido",
      },
    ]);
    expect(await notices(respSonido)).toEqual([]);
  });

  it("marcarlo de nuevo no repite el aviso", async () => {
    await mark(respSonido);
    expect(await notices(coordinator)).toHaveLength(1);
    expect(await marks()).toEqual([sonido]);
    expect(await rowOf(coordinator)).toMatchObject({ state: "ready" });
  });
});

describe("si alguien se baja después, vuelve solo a «Armando»", () => {
  it("la baja de una persona asignada devuelve el equipo a «Armando» sin escribir nada", async () => {
    const assignment = (
      await db.query<{ id: string }>(
        `select id from public.assignments where meeting_id='${meeting}'`,
      )
    ).rows[0].id;
    await db.exec(
      `update public.assignments set status='pending',responded_at=null where id='${assignment}'`,
    );
    expect(await rowOf(coordinator)).toMatchObject({ state: "ready" });
    await answer(anaUser, assignment, "unavailable");
    expect(await rowOf(coordinator)).toMatchObject({
      state: "building",
      confirmed: 0,
      required: 2,
    });
    expect(await marks()).toEqual([sonido]);
  });

  it("volver a marcarlo deja «Listo» y avisa otra vez", async () => {
    expect((await mark(respSonido)).rows[0].r).toMatchObject({
      state: "ready",
    });
    expect(await rowOf(coordinator)).toMatchObject({ state: "ready" });
    expect(await notices(coordinator)).toHaveLength(2);
  });

  it("una baja anterior a la marca no la invalida: el Responsable ya la vio", async () => {
    // Otra reunión: alguien se bajó antes de que el equipo quedara listo.
    await db.exec(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id,status,responded_at)
       select '${org}','${later}',p.id,'${ana}','${sonido}','${consola}','unavailable',now()
       from public.meeting_required_positions p
       where p.meeting_id='${later}' and p.team_id='${sonido}'`,
    );
    await mark(respSonido, sonido, later);
    expect(await rowOf(coordinator, sonido, later)).toMatchObject({
      state: "ready",
      confirmed: 0,
      required: 1,
    });
    expect(await notices(coordinator)).toHaveLength(3);
  });
});

describe("solo el Responsable del equipo marca", () => {
  it.each([
    ["Responsable de otro equipo", respAlabanza],
    ["Coordinador de reunión", coordinator],
    ["Administración", admin],
    ["Integrante", integrante],
    ["Administración de otra iglesia", otherAdmin],
  ])("%s no puede marcar y no deja rastro", async (_name, user) => {
    const before = await marks();
    const noticesBefore = (
      await db.query(
        "select id from public.assignment_notifications where kind='team_ready' order by id",
      )
    ).rows.length;
    await expect(mark(user)).rejects.toMatchObject(forbidden);
    expect(await marks()).toEqual(before);
    expect(
      (
        await db.query(
          "select id from public.assignment_notifications where kind='team_ready' order by id",
        )
      ).rows.length,
    ).toBe(noticesBefore);
  });

  it("una reunión cerrada no se marca", async () => {
    await expect(mark(respSonido, sonido, finished)).rejects.toMatchObject({
      code: "CU002",
      message: "Meeting closed",
    });
    await expect(mark(respSonido, sonido, cancelled)).rejects.toMatchObject({
      code: "CU002",
      message: "Meeting closed",
    });
    await mark(respSonido);
  });

  it("un borrador sin publicar no se lee ni se marca", async () => {
    await expect(mark(respSonido, sonido, draft)).rejects.toMatchObject(
      forbidden,
    );
    expect(await meetingsOf(respSonido)).not.toContainEqual(
      expect.objectContaining({ meetingId: draft }),
    );
  });
});

// Decisión del propietario del 25/12/2026: con una tarea necesaria sin hacer el
// equipo no está listo, y si se reabre después vuelve solo a «Armando».
describe("tareas necesarias", () => {
  const task = async (title: string, required: boolean) =>
    (
      await db.query<{ id: string }>(
        `insert into public.area_tasks(org_id,meeting_id,team_id,title,required)
         values ('${org}','${meeting}','${sonido}','${title}',${required}) returning id`,
      )
    ).rows[0].id;
  const done = (id: string, value: boolean) =>
    as(respSonido, `select public.set_area_task_done('${id}',${value})`);
  const state = async () => (await rowOf(coordinator))?.state;

  it("una opcional sin hacer no cambia nada", async () => {
    await mark(respSonido);
    await task("Ordenar cables", false);
    expect(await state()).toBe("ready");
  });

  it("una necesaria sin hacer lo devuelve a «Armando» y no deja marcar", async () => {
    const saved = await marks();
    const sent = (await notices(coordinator)).length;
    const pending = await task("Probar micrófonos", true);
    expect(await state()).toBe("building");
    await expect(mark(respSonido)).rejects.toMatchObject({
      code: "CU528",
      message: "Pending tasks",
    });
    expect(await marks()).toEqual(saved);
    expect(await notices(coordinator)).toHaveLength(sent);
    // Hecha después de la marca: el Responsable vuelve a marcar.
    await done(pending, true);
    expect(await state()).toBe("building");
    await mark(respSonido);
    expect(await state()).toBe("ready");
    expect(await notices(coordinator)).toHaveLength(sent + 1);
  });

  it("reabrirla lo devuelve a «Armando», también al terminarla de nuevo", async () => {
    const { rows } = await db.query<{ id: string }>(
      "select id from public.area_tasks where title='Probar micrófonos'",
    );
    await done(rows[0].id, false);
    expect(await state()).toBe("building");
    expect((await meetingsOf(respSonido))[0].state).toBe("building");
    await done(rows[0].id, true);
    expect(await state()).toBe("building");
    await mark(respSonido);
    expect(await state()).toBe("ready");
  });

  it("cerrar otra vez una ya hecha no vence la marca", async () => {
    await db.exec("select pg_sleep(0.01)");
    const { rows } = await db.query<{ id: string }>(
      "select id from public.area_tasks where title='Probar micrófonos'",
    );
    await done(rows[0].id, true);
    expect(await state()).toBe("ready");
  });

  it("quien no puede marcar no se entera de las tareas", async () => {
    const pending = await task("Revisar pilas", true);
    await expect(mark(coordinator)).rejects.toMatchObject(forbidden);
    await db.exec(
      `update public.area_tasks set required=false where id='${pending}'`,
    );
    expect(await state()).toBe("ready");
  });

  it("no cuentan una propuesta, una cancelada ni la de otro equipo", async () => {
    await db.exec(`insert into public.area_tasks(org_id,meeting_id,team_id,title,required,status,proposed_by)
      values ('${org}','${meeting}','${sonido}','Propuesta',true,'proposed','${id(anaUser)}'),
             ('${org}','${meeting}','${sonido}','Cancelada',true,'cancelled',null),
             ('${org}','${meeting}','${alabanza}','De otro equipo',true,'active',null)`);
    expect(await state()).toBe("ready");
    // El estado y la marca las descartan por separado: la marca también pasa.
    await expect(mark(respSonido)).resolves.toBeTruthy();
    expect(await state()).toBe("ready");
  });

  it("«Lista» en Preparación rechaza igual, con el mismo código", async () => {
    const ready = () =>
      as(
        respSonido,
        `select public.set_area_state('${meeting}','${sonido}','ready')`,
      );
    const pending = await task("Cargar baterías", true);
    await expect(ready()).rejects.toMatchObject({
      code: "CU528",
      message: "Pending tasks",
    });
    await done(pending, true);
    await expect(ready()).resolves.toBeTruthy();
    await mark(respSonido);
    expect(await state()).toBe("ready");
  });

  it("aplicar la migración otra vez no cambia ninguna función", async () => {
    const definitions = async () =>
      (
        await db.query<{ d: string }>(
          `select pg_get_functiondef(f::regprocedure) d from unnest(array[
             'private.team_ready_state(uuid,uuid)',
             'public.mark_team_ready(uuid,uuid)',
             'public.set_area_state(uuid,uuid,text)',
             'public.set_area_task_done(uuid,boolean)']) f`,
        )
      ).rows;
    const before = await definitions();
    await db.exec(
      readFileSync(
        "supabase/migrations/20270218130300_equipo_listo_tareas.sql",
        "utf8",
      ),
    );
    expect(before).toHaveLength(4);
    expect(await definitions()).toEqual(before);
  });
});

describe("lecturas del estado", () => {
  it("solo devuelve los equipos que quien mira puede armar", async () => {
    expect((await board(integrante)).map((x) => x.teamId)).toEqual([]);
    expect((await board(coordinator)).map((x) => x.teamId)).toEqual([
      alabanza,
      sonido,
    ]);
    expect((await board(respAlabanza)).map((x) => x.teamId)).toEqual([
      alabanza,
    ]);
    await expect(board(otherAdmin)).rejects.toMatchObject(forbidden);
  });

  it("el Responsable ve las reuniones de su equipo con su estado", async () => {
    const rows = await meetingsOf(respSonido);
    expect(rows.map((r) => [r.meetingId, r.date, r.state])).toEqual([
      [meeting, day, "ready"],
      [later, laterDay, "ready"],
    ]);
    await expect(meetingsOf(respAlabanza)).rejects.toMatchObject(forbidden);
  });

  it("la anónima no puede ejecutar ninguna de las tres", async () => {
    await expect(
      as(null, `select public.team_ready_board('${meeting}')`),
    ).rejects.toMatchObject(denied);
    await expect(
      as(null, `select public.mark_team_ready('${meeting}','${sonido}')`),
    ).rejects.toMatchObject(denied);
    await expect(
      as(null, `select public.team_ready_meetings('${sonido}')`),
    ).rejects.toMatchObject(denied);
  });
});
