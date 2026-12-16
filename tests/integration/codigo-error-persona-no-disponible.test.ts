import { afterEach, beforeEach, expect, it } from "vitest";
import { e18World, P, org, id } from "../helpers/e18-world";

// Códigos de error estables, etapa 1: «Person unavailable» sale con SQLSTATE
// CU101 (la app lo lee en `error.code`) y con el MISMO texto de siempre. Los
// dos lugares de SQL que dejan el puesto libre cuando la persona está ausente
// (carga automática y copia de dotación) atrapan ese código, no el texto.
let x: Awaited<ReturnType<typeof e18World>>;
const meeting = id(9701);
const day = "2030-03-04";

type PgError = { code?: string; message?: string; hint?: string };
async function failure(sql: string): Promise<PgError> {
  try {
    await x.w.db.exec(sql);
  } catch (e) {
    return e as PgError;
  }
  throw new Error("la consulta no falló");
}

beforeEach(async () => {
  x = await e18World();
  await x.w.db.exec(`
    insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo','${day}','10:00');
    insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${P.musicResp}','${day}','${day}');`);
});
afterEach(() => x.w.db.close());

it("el trigger de asignaciones rechaza con CU101, el texto de siempre y la persona en el hint", async () => {
  const e = await failure(
    `insert into public.assignments(org_id,meeting_id,person_id,team_id)
     values('${org}','${meeting}','${P.musicResp}','${x.teams.music}')`,
  );
  expect(e.code).toBe("CU101");
  expect(e.message).toBe("Person unavailable");
  expect(e.hint).toBe(P.musicResp);
});

it("la verificación de participantes y partes también sale con CU101", async () => {
  const e = await failure(
    `select private.require_participant_available('${org}','${meeting}','${P.musicResp}','${day}')`,
  );
  expect(e.code).toBe("CU101");
  expect(e.message).toBe("Person unavailable");
});

it("una persona disponible (u otro día) no dispara el error", async () => {
  await x.w.db.exec(
    `select private.require_participant_available('${org}','${meeting}','${P.musicResp}','2030-03-05')`,
  );
  await x.w.db.exec(
    `select private.require_participant_available('${org}','${meeting}','${P.musicCollab}','${day}')`,
  );
});

it("carga y copia atrapan el código, no el texto (si se vuelve a `raise_exception` + sqlerrm, esto falla)", async () => {
  for (const fn of ["load_position", "copy_meeting_staffing"]) {
    const defs = (
      await x.w.db.query<{ d: string }>(
        `select pg_get_functiondef(p.oid) d from pg_proc p
          where p.pronamespace = 'private'::regnamespace and p.proname = '${fn}'`,
      )
    ).rows.map((r) => r.d);
    expect(defs.length, fn).toBeGreaterThan(0);
    for (const def of defs) {
      expect(def, fn).toContain("sqlstate 'CU101'");
      expect(def, fn).not.toMatch(/sqlerrm\s*<>\s*'Person unavailable'/);
    }
  }
});

it("el parche conserva SECURITY DEFINER, search_path vacío y sin EXECUTE para anon/authenticated", async () => {
  const { rows } = await x.w.db.query<{
    name: string;
    definer: boolean;
    config: string[] | null;
    anon: boolean;
    authed: boolean;
  }>(
    `select p.proname name, p.prosecdef definer, p.proconfig config,
            has_function_privilege('anon', p.oid, 'execute') anon,
            has_function_privilege('authenticated', p.oid, 'execute') authed
       from pg_proc p
      where p.pronamespace = 'private'::regnamespace
        and p.proname in ('guard_unavailable_assignment','require_participant_available','load_position','copy_meeting_staffing')`,
  );
  expect(rows.map((r) => r.name).sort()).toEqual([
    "copy_meeting_staffing",
    "guard_unavailable_assignment",
    "load_position",
    "require_participant_available",
  ]);
  for (const r of rows) {
    expect(r.definer, r.name).toBe(true);
    expect(r.config, r.name).toEqual(['search_path=""']);
    expect(r.anon, r.name).toBe(false);
    expect(r.authed, r.name).toBe(false);
  }
});
