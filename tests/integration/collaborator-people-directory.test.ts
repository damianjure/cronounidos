import { afterAll, beforeAll, expect, it } from "vitest";
import {
  as,
  createWorld,
  Db,
  id,
  music,
  org,
  U,
} from "../helpers/music-fixture";
let db: Db;
beforeAll(async () => {
  db = await createWorld();
  await db.exec(`update public.profiles set org_id='${org}', person_id='${id(U.admin + 1000)}' where user_id='${id(U.admin)}';
    insert into public.team_memberships(org_id,team_id,person_id) values
    ('${org}','${music}','${id(U.musicResp + 1000)}'),
    ('${org}','${music}','${id(U.musicCollab + 1000)}'),
    ('${org}','${music}','${id(U.musicViewer + 1000)}') on conflict (team_id,person_id) do nothing`);
});
afterAll(async () => db.close());
const names = async (user: number) =>
  (
    await as(
      db,
      user,
      `select first_name||' '||last_name as name from public.people where org_id='${org}' order by name`,
    )
  ).rows.map((r) => r.name);
it("lets a collaborator see teammates, all Responsables, and Admin, but not unrelated people", async () => {
  const visible = await names(U.musicCollab);
  expect(visible).toContain("Persona N3");
  expect(visible).toContain("Persona N4");
  expect(visible).toContain("Persona N2");
  expect(visible).toContain("Persona N7");
  expect(visible).toContain("Persona N1");
  expect(visible).not.toContain("Persona N10");
  expect(visible).toContain("Persona N5");
});
it("does not grant the directory to Solo ve or Consulta", async () => {
  for (const user of [U.musicViewer, U.pastor]) {
    const allowed = await as(
      db,
      user,
      `select public.can_view_people('${org}') as allowed`,
    );
    expect(allowed.rows[0].allowed).toBe(false);
  }
});
it("keeps access tenant-scoped", async () => {
  const rows = await as(
    db,
    U.musicCollab,
    `select id from public.people where org_id='${id(101)}'`,
  );
  expect(rows.rows).toHaveLength(0);
});

it("returns team responsibility labels to Colabora and refuses roles outside the directory", async () => {
  const result = await as(
    db,
    U.musicCollab,
    `select label from public.directory_team_references('${org}')`,
  );
  expect(result.rows.map((row) => row.label)).toEqual(
    expect.arrayContaining([
      "Responsable · Música",
      "Responsable · Sonido",
      "Responsable · Multimedia",
      "Administración",
    ]),
  );
  for (const user of [U.musicViewer, U.pastor])
    await expect(
      as(db, user, `select * from public.directory_team_references('${org}')`),
    ).rejects.toThrow(/Forbidden/);
});

// E17 T6 (S6): además de compañeros, Responsables y Administración, un Integrante
// ve a las personas asignadas a reuniones y tareas que tiene autorizadas.
// Teléfono, correo y demás contacto no se abren por eso.
it("E17 T6: ve a quien está asignado en su misma reunión, no a quien está en otra", async () => {
  const meeting = (
    await db.query<{ id: string }>(
      `select meeting_id as id from public.assignments limit 1`,
    )
  ).rows[0].id;
  const before = await names(U.musicCollab);
  expect(before).not.toContain("Persona N12"); // Integrante de Sonido, sin relación
  expect(before).not.toContain("Persona N13");
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,block_id,person_id,team_id,status)
     values('${org}','${meeting}',(select id from public.meeting_blocks order by sort_order limit 1),'${id(U.musicCollab + 1000)}','${music}','pending')`,
  );
  const after = await names(U.musicCollab);
  expect(after).toContain("Persona N12"); // asignado en la misma reunión
  expect(after).not.toContain("Persona N10"); // sigue sin relación
});

it("E17 T6: ver a esa persona no abre su teléfono ni su correo", async () => {
  await db.exec(
    `insert into public.person_contacts(org_id,person_id,email,phone) values('${org}','${id(U.assigned + 1000)}','ficticio@example.invalid','+5491100000000')`,
  );
  const r = await as(
    db,
    U.musicCollab,
    `select * from public.person_contacts where person_id='${id(U.assigned + 1000)}'`,
  );
  expect(r.rows).toHaveLength(0);
});

it("E17 T6: ve a quien comparte una tarea que tiene autorizada, y solo en la suya", async () => {
  await db.exec(
    `insert into public.area_tasks(id,org_id,meeting_id,team_id,title) values('${id(900)}','${org}',(select meeting_id from public.assignments limit 1),'${music}','Tarea ficticia');
     insert into public.area_task_assignees(task_id,org_id,person_id) values('${id(900)}','${org}','${id(U.musicCollab + 1000)}'),('${id(900)}','${org}','${id(U.plain + 1000)}')`,
  );
  expect(await names(U.musicCollab)).toContain("Persona N10");
  // quien no está en esa tarea no gana nada por ella
  expect(await names(U.streamCollab)).not.toContain("Persona N10");
});

it("E17 T6: una asignación no disponible o una cuenta sin nivel de equipo no abre el directorio", async () => {
  // Persona N13 (Transmisión) asignada y luego «no disponible» en la reunión de musicCollab.
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,block_id,person_id,team_id,status)
     values('${org}',(select meeting_id from public.assignments limit 1),(select id from public.meeting_blocks order by sort_order limit 1),'${id(U.streamCollab + 1000)}','${music}','unavailable')`,
  );
  expect(await names(U.musicCollab)).not.toContain("Persona N13");
  // musicViewer no tiene nivel en ningún equipo: aunque se lo asigne, no gana nada.
  await db.exec(
    `update public.profiles set person_id='${id(U.musicViewer + 1000)}', org_id='${org}' where user_id='${id(U.musicViewer)}';
     insert into public.assignments(org_id,meeting_id,block_id,person_id,team_id,status)
     values('${org}',(select meeting_id from public.assignments limit 1),(select id from public.meeting_blocks order by sort_order limit 1),'${id(U.musicViewer + 1000)}','${music}','pending')`,
  );
  expect(await names(U.musicViewer)).not.toContain("Persona N12");
});
