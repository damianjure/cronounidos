import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, bootstrap, createDb, id, ids } from "./support/e20-db";

// Decisión del 29/11/2026 (13): «Veces este año» en Mi servicio cuenta
// participación real, no asignaciones confirmadas. La RPC deriva la persona de
// auth.uid() (nunca la recibe), exige membresía y devuelve un número: cuenta
// reuniones distintas del año donde el estado efectivo es «trabajó» o
// «participación parcial», sumando la participación fuera de equipo vigente y
// sin duplicar la reunión que aparece en ambos lados.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];

const ana = ids.ana,
  beto = ids.beto,
  cris = ids.cris;
const ANA = 4,
  BETO = 6,
  CRIS = 10,
  NO_PERSON = 8,
  FOREIGN = 7;
const vocalRole = id(211);

const count = async (user: number | null, year = 2026, target = ids.org) =>
  (
    await as(
      user,
      `select public.my_participation_count('${target}',${year}) n`,
    )
  ).rows[0].n as number;

/** Una reunión con su revisión vigente; el borrador no publica. */
const meet = async (n: number, date: string, status: string) => {
  const meeting = id(1000 + n),
    rev = id(1100 + n);
  const published = status !== "draft";
  await db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time,status)
     values('${meeting}','${ids.org}','Reunión ${n}','${date}','20:00','draft');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,published_at,title,local_date,start_local_time)
     values('${rev}','${ids.org}','${meeting}',1,'${id(1)}','${date}T20:00:00Z',${published ? "now()" : "null"},'Reunión ${n}','${date}','20:00');
     update public.meetings set ${
       published
         ? `published_revision_id='${rev}', `
         : `draft_revision_id='${rev}', `
     }status='${status}' where id='${meeting}';`,
  );
  return meeting;
};

const position = async (
  n: number,
  meeting: string,
  role = ids.role,
  team = ids.sonido,
) => {
  const pos = id(1200 + n);
  await db.exec(
    `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
     values('${pos}','${ids.org}','${meeting}','${team}','${role}','required',${n})`,
  );
  return pos;
};

const assign = (
  n: number,
  meeting: string,
  pos: string,
  person: string,
  status = "confirmed",
) =>
  db.exec(
    `insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status)
     values('${id(1300 + n)}','${ids.org}','${meeting}','${pos}','${person}','${status}')`,
  );

const live = (meeting: string, person: string, user: number) =>
  db.exec(
    `insert into private.live_participants(meeting_id,person_id,user_id) values('${meeting}','${person}','${id(user)}')`,
  );

const record = (meeting: string, team: string, person: string, state: string) =>
  db.exec(
    `insert into private.participation_records(meeting_id,team_id,person_id,org_id,state,set_by)
     values('${meeting}','${team}','${person}','${ids.org}','${state}','${id(1)}')`,
  );

const outside = (
  meeting: string,
  target: string,
  person: string | null,
  state: string,
) =>
  db.exec(
    `insert into private.non_team_participation_events(org_id,meeting_id,target_kind,target_id,person_id,state,actor_user_id)
     values('${ids.org}','${meeting}','participant','${target}',${person ? `'${person}'` : "null"},'${state}','${id(1)}')`,
  );

const functionRow = async () =>
  (
    await db.query<{
      args: string;
      result: string;
      definer: boolean;
      config: string[] | null;
      anon: boolean;
      auth: boolean;
    }>(
      `select pg_get_function_identity_arguments(p.oid) args, pg_get_function_result(p.oid) result,
              p.prosecdef definer, p.proconfig config,
              has_function_privilege('anon',p.oid,'execute') anon,
              has_function_privilege('authenticated',p.oid,'execute') auth
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname='public' and p.proname='my_participation_count'`,
    )
  ).rows;

beforeAll(async () => {
  db = await createDb();
  await bootstrap(db);
  ({ as } = actor(db));
  await db.exec(
    `insert into public.roles(id,org_id,team_id,name) values('${vocalRole}','${ids.org}','${ids.alabanza}','Voz')`,
  );

  // 1 · confirmada en un puesto del equipo, reunión terminada.
  const a1 = await meet(1, "2026-03-08", "finished");
  await assign(1, a1, await position(1, a1), ana);
  // 2 · capturada en el vivo y en el equipo: cuenta.
  const a2 = await meet(2, "2026-04-05", "finished");
  await live(a2, ana, ANA);
  // 3 · corregida a «no trabajó» después de estar confirmada: no cuenta.
  const a3 = await meet(3, "2026-05-03", "finished");
  await assign(3, a3, await position(3, a3), ana);
  await record(a3, ids.sonido, ana, "not_worked");
  // 4 · otro año, con dos personas distintas.
  const a4 = await meet(4, "2025-12-14", "finished");
  const pos4 = await position(4, a4);
  await assign(4, a4, pos4, ana);
  await assign(41, a4, await position(41, a4), beto);
  // 5 · pendiente, no confirmada: no cuenta.
  const a5 = await meet(5, "2026-06-07", "published");
  await assign(5, a5, await position(5, a5), ana, "pending");
  // 6 · borrador: no cuenta.
  const a6 = await meet(6, "2026-07-05", "draft");
  await assign(6, a6, await position(6, a6), ana);
  // 7 · participación fuera de equipo: cuenta.
  const a7 = await meet(7, "2026-08-02", "finished");
  await outside(a7, id(1401), ana, "worked");
  // 8 · en el equipo y fuera del equipo en la misma reunión: cuenta una vez.
  const a8 = await meet(8, "2026-09-06", "finished");
  await assign(8, a8, await position(8, a8), ana);
  await outside(a8, id(1402), ana, "worked");
  // 9 · el último evento de la reunión es «no trabajó»: no cuenta.
  const a9 = await meet(9, "2026-10-04", "finished");
  await outside(a9, id(1403), ana, "worked");
  await outside(a9, id(1403), ana, "not_worked");
  // 10 · dos equipos la misma reunión: cuenta una vez.
  const a10 = await meet(10, "2026-10-11", "finished");
  await assign(10, a10, await position(10, a10), ana);
  await assign(11, a10, await position(11, a10, vocalRole, ids.alabanza), ana);
  // 11 · reunión cancelada: no cuenta.
  const a11 = await meet(11, "2026-11-01", "cancelled");
  await assign(12, a11, await position(12, a11), ana);
  // 12 · futura publicada con asignación confirmada: no cuenta todavía.
  const a12 = await meet(13, "2099-05-03", "published");
  await assign(13, a12, await position(13, a12), ana);
});

afterAll(async () => await db.close());

describe("my_participation_count", () => {
  it("cuenta solo la participación efectiva del año, una vez por reunión", async () => {
    // 1 (confirmada), 2 (en el vivo), 7 y 8 (fuera del equipo) y 10 (dos equipos).
    expect(await count(ANA)).toBe(5);
  });

  it("no cuenta «no trabajó», lo no confirmado, el borrador ni lo cancelado", async () => {
    // Las reuniones 3, 5, 6, 9 y 11 no suman; ninguna de ellas está en el 5.
    expect(await count(ANA)).toBe(5);
    expect(await count(CRIS)).toBe(0);
  });

  it("separa el año y a la persona: nadie cuenta lo de otro", async () => {
    expect(await count(ANA, 2025)).toBe(1);
    expect(await count(BETO, 2025)).toBe(1);
    expect(await count(BETO, 2026)).toBe(0);
  });

  it("un registro «trabajó» o «parcial» cuenta aunque no haya asignación confirmada", async () => {
    // Año aparte (2024) para no tocar los conteos de 2025 y 2026: aquí el
    // registro del equipo es la única causa de que la reunión cuente.
    const w = await meet(20, "2024-03-03", "finished");
    await record(w, ids.sonido, cris, "worked");
    const p = await meet(21, "2024-04-07", "finished");
    await record(p, ids.sonido, cris, "partial");
    const n = await meet(22, "2024-05-05", "finished");
    await record(n, ids.sonido, cris, "not_worked");
    expect(await count(CRIS, 2024)).toBe(2);
  });

  it("una cuenta sin persona en el directorio recibe 0, no un error", async () => {
    expect(await count(NO_PERSON)).toBe(0);
  });

  it("una cuenta de otra iglesia no obtiene nada", async () => {
    await expect(count(FOREIGN)).rejects.toThrow(/Forbidden/);
    expect(await count(FOREIGN, 2026, ids.otherOrg)).toBe(0);
  });

  it("no hay forma de pedir el conteo de otra persona", async () => {
    const [fn] = await functionRow();
    expect(fn.args).toBe("p_org uuid, p_year integer");
    expect(fn.result).toBe("integer");
    // La persona no es un parámetro: pasar una tercera no elige a nadie.
    await expect(
      as(
        ANA,
        `select public.my_participation_count('${ids.org}',2026,'${cris}')`,
      ),
    ).rejects.toThrow(/function/i);
    expect(await count(ANA)).toBe(5);
  });

  it("es una función cerrada: definer, sin search_path y sin el anónimo", async () => {
    const [fn] = await functionRow();
    expect(fn.definer).toBe(true);
    expect(fn.config?.join(",")).toMatch(/search_path=/);
    expect(fn.anon).toBe(false);
    expect(fn.auth).toBe(true);
    await expect(count(null)).rejects.toThrow(/permission denied/);
  });

  it("no cuenta una reunión futura aunque tenga la asignación confirmada", async () => {
    expect(await count(ANA, 2099)).toBe(0);
  });
});
