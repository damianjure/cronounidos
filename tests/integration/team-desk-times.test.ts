import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { actor, createSeededDb, id, ids } from "./support/e20-db";

// Why «Equipo» asks for `assign` before counting how often each one served:
// whoever only plans may ask availability, yet reads no assignments.
let db: PGlite;
const planner = 3;
const responsible = 5;

beforeAll(async () => {
  db = await createSeededDb();
  const position = id(330);
  await db.exec(`
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values
  ('${position}','${ids.org}','${ids.meeting}','${ids.sonido}','${ids.role}','required');
insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values
  ('${ids.org}','${ids.meeting}','${position}','${ids.ana}','confirmed');`);
});
afterAll(async () => {
  await db?.close();
});

it("gives a planner the people to ask and none of their assignments", async () => {
  const { as } = actor(db);
  const people = await as(
    planner,
    `select * from public.team_askable_people('${ids.sonido}')`,
  );
  expect(people.rows).not.toHaveLength(0);
  const assigns = await as(
    planner,
    `select public.has_permission('${ids.org}','assign','${ids.sonido}') as ok`,
  );
  expect(assigns.rows).toEqual([{ ok: false }]);
  const read = (who: number) => as(who, "select id from public.assignments");
  expect((await read(planner)).rows).toEqual([]);
  expect((await read(responsible)).rows).toHaveLength(1);
});
