import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, bootstrap, createDb, id, ids } from "./support/e20-db";

// Huecos del inventario de seguridad (30/11/2026): datos privados de personas y
// funciones que cambian quién manda en un equipo. Cada negativa se compara con
// un control positivo, para que un rechazo no pueda ser un argumento mal armado.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
let outcome: ReturnType<typeof actor>["outcome"];
const ADMIN = 1,
  RESP_SONIDO = 5,
  RESP_ALABANZA = 9,
  FOREIGN = 7;
const { org, ana, sonido, alabanza } = ids;

const count = async (sql: string) =>
  Number((await db.query<{ n: string }>(sql)).rows[0].n);

beforeAll(async () => {
  db = await createDb();
  await bootstrap(db);
  ({ as, outcome } = actor(db));
});
afterAll(async () => await db.close());

describe("datos privados de una persona (nota y cumpleaños)", () => {
  it("control: Administración guarda la nota y el cumpleaños de su iglesia", async () => {
    expect(
      await outcome(
        ADMIN,
        `select public.set_person_note('${org}','${ana}','Prefiere sentarse adelante')`,
      ),
    ).toBe("ALLOWED");
    expect(
      await outcome(
        ADMIN,
        `select public.set_person_birthday('${org}','${ana}',14,3,null)`,
      ),
    ).toBe("ALLOWED");
    expect(await count(`select count(*) n from public.person_notes`)).toBe(1);
    expect(await count(`select count(*) n from public.person_birthdays`)).toBe(
      1,
    );
  });

  it("alguien de otra iglesia no las lee ni por la tabla ni por la función", async () => {
    const notes = await as(FOREIGN, `select note from public.person_notes`);
    const days = await as(FOREIGN, `select day from public.person_birthdays`);
    expect(notes.rows).toEqual([]);
    expect(days.rows).toEqual([]);
  });

  it("alguien de otra iglesia no puede guardar ni pisar la nota ni el cumpleaños", async () => {
    for (const sql of [
      `select public.set_person_note('${org}','${ana}','Pisada')`,
      `select public.set_person_birthday('${org}','${ana}',1,1,null)`,
    ])
      expect(await outcome(FOREIGN, sql)).toMatch(/Forbidden/);
    const kept = await db.query<{ note: string }>(
      `select note from public.person_notes`,
    );
    expect(kept.rows).toEqual([{ note: "Prefiere sentarse adelante" }]);
    const day = await db.query<{ day: number }>(
      `select day from public.person_birthdays`,
    );
    expect(day.rows).toEqual([{ day: 14 }]);
  });

  it("una cuenta sin sesión no puede guardar", async () => {
    expect(
      await outcome(
        null,
        `select public.set_person_note('${org}','${ana}','Anónima')`,
      ),
    ).toMatch(/permission denied|Forbidden/i);
  });
});

describe("quién manda en un equipo", () => {
  const teamFlag = async (team: string) =>
    (
      await db.query<{ f: boolean }>(
        `select program_managed f from public.teams where id='${team}'`,
      )
    ).rows[0].f;

  it("control: Administración autoriza a Programa a gestionar un equipo", async () => {
    expect(
      await outcome(
        ADMIN,
        `select public.authorize_program_team('${sonido}', true)`,
      ),
    ).toBe("ALLOWED");
    expect(await teamFlag(sonido)).toBe(true);
    await as(ADMIN, `select public.authorize_program_team('${sonido}', false)`);
    expect(await teamFlag(sonido)).toBe(false);
  });

  it("otra iglesia y un Responsable de otro equipo no pueden autorizarlo", async () => {
    for (const user of [FOREIGN, RESP_SONIDO, RESP_ALABANZA])
      expect(
        await outcome(
          user,
          `select public.authorize_program_team('${sonido}', true)`,
        ),
      ).toMatch(/Forbidden/);
    expect(await teamFlag(sonido)).toBe(false);
  });

  it("nadie fuera de Administración cambia los Responsables de un equipo", async () => {
    const before = await count(
      `select count(*) n from public.permission_grants where team_id='${sonido}'`,
    );
    for (const user of [FOREIGN, RESP_ALABANZA, RESP_SONIDO])
      expect(
        await outcome(
          user,
          `select public.set_team_responsible('${sonido}','${id(4)}', true)`,
        ),
      ).toMatch(/Forbidden/);
    expect(
      await count(
        `select count(*) n from public.permission_grants where team_id='${sonido}'`,
      ),
    ).toBe(before);
  });

  it("cargar una tarea en un área se rechaza por permiso y no deja nada guardado", async () => {
    const call = (user: number, team: string) =>
      outcome(
        user,
        `select public.save_area_task('${ids.meeting}','${team}',null,'Tarea ajena',null,false,'[]'::jsonb,null)`,
      );
    // Control: Administración sí puede, así que los rechazos de abajo son por
    // permiso y no por un argumento mal armado.
    expect(await call(ADMIN, sonido)).toBe("ALLOWED");
    expect(await count(`select count(*) n from public.area_tasks`)).toBe(1);
    for (const user of [FOREIGN, 8, 3])
      expect(await call(user, sonido)).toMatch(/Forbidden/);
    expect(await count(`select count(*) n from public.area_tasks`)).toBe(1);
  });
});
