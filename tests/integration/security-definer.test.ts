import { beforeAll, afterAll, describe, it, expect } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// Contrato de seguridad: toda función SECURITY DEFINER expuesta en `public`
// debe fijar search_path vacío, no ser ejecutable por anon (salvo la agenda
// pública) y, si authenticated puede ejecutarla, contener una guarda explícita.
// Agregar una excepción exige justificarla aquí y en docs/DATABASE.md.
const anonAllowed = new Set([
  "public_agenda",
  "public_now",
  "public_meeting_place",
  "public_meeting_header",
  "public_meeting_card",
  // The state of a link whose token the caller already has, nothing else.
  "member_link_state",
]);
const guardExempt = new Map([
  [
    "public_meeting_card",
    "lo que dice de la reunión el enlace compartido, por id exacto y sin personas (27/12/2026)",
  ],
  [
    "public_meeting_header",
    "solo iglesia, título y serie de una reunión publicada (problema viejo 9, 08/12/2026)",
  ],
  [
    "public_meeting_place",
    "solo la dirección de la iglesia de una reunión publicada (DECISIONS 29/11/2026, ítem 33)",
  ],
  ["public_agenda", "proyección pública mínima aprobada (DECISIONS 6)"],
  [
    "public_now",
    "«Ahora» público: solo el título del bloque público actual (U12)",
  ],
]);
const guard = /private\.\w+\s*\(|auth\.uid\s*\(\s*\)/i;

let db: PGlite;
type Fn = {
  name: string;
  signature: string;
  config: string[] | null;
  src: string;
  anon: boolean;
  authenticated: boolean;
};
let fns: Fn[] = [];
let privatePublicExec: string[] = [];
let privateDefiners: string[] = [];

beforeAll(async () => {
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  const { rows } = await db.query<Fn>(
    `select p.proname as name, p.oid::regprocedure::text as signature, p.proconfig as config, p.prosrc as src,
            has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
            has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef
      order by 2`,
  );
  fns = rows;
  const priv = await db.query<{ signature: string }>(
    `select p.oid::regprocedure::text as signature
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' and p.prosecdef
        and (p.proacl is null or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0))
      order by 1`,
  );
  privatePublicExec = priv.rows.map((r) => r.signature);
  const definers = await db.query<{ signature: string }>(
    `select p.oid::regprocedure::text as signature
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' and p.prosecdef`,
  );
  privateDefiners = definers.rows.map((r) => r.signature);
});
afterAll(async () => {
  await db.close();
});

// TEST-1: the SECURITY INVOKER wrappers (has_permission, set_person_note, ...)
// were outside the contract above; anon must not execute any of them either.
describe("contrato de anon sobre funciones SECURITY INVOKER en public", () => {
  it("anon no ejecuta ninguna función invoker de public (salvo las aprobadas)", async () => {
    const { rows } = await db.query<{ signature: string; name: string }>(
      `select p.oid::regprocedure::text as signature, p.proname as name
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and not p.prosecdef and p.prokind = 'f'
          and has_function_privilege('anon', p.oid, 'EXECUTE')
          and p.prorettype <> 'trigger'::regtype
        order by 1`,
    );
    const bad = rows
      .filter((r) => !anonAllowed.has(r.name))
      .map((r) => r.signature);
    expect(bad).toEqual([]);
  });
});

describe("contrato SECURITY DEFINER en public", () => {
  it("encuentra las funciones a auditar", () => {
    expect(fns.length).toBeGreaterThan(0);
  });
  it("todas fijan search_path vacío", () => {
    const bad = fns
      .filter(
        (f) => !(f.config ?? []).some((c) => /^search_path=(""|)$/.test(c)),
      )
      .map((f) => f.signature);
    expect(bad).toEqual([]);
  });
  it("anon solo ejecuta las funciones públicas aprobadas", () => {
    const bad = fns
      .filter((f) => f.anon && !anonAllowed.has(f.name))
      .map((f) => f.signature);
    expect(bad).toEqual([]);
  });
  it("las ejecutables por authenticated tienen una guarda explícita", () => {
    const bad = fns
      .filter(
        (f) =>
          (f.authenticated || f.anon) &&
          !guardExempt.has(f.name) &&
          !guard.test(f.src),
      )
      .map((f) => f.signature);
    expect(bad).toEqual([]);
  });
});

describe("contrato SECURITY DEFINER en private", () => {
  // `private` no está expuesto por la API, pero ninguna función DEFINER debe
  // conservar el EXECUTE que Postgres concede a PUBLIC por defecto: los
  // grants a anon/authenticated se otorgan de forma explícita.
  it("audita las funciones que conservaban el grant de PUBLIC", () => {
    // Sin ellas el chequeo siguiente pasaría sin probar nada.
    expect(privateDefiners).toEqual(
      expect.arrayContaining([
        "private.queue_resource_file_cleanup()",
        "private.require_resource_file(uuid,text)",
      ]),
    );
  });
  it("ninguna es ejecutable por PUBLIC", () => {
    expect(privatePublicExec).toEqual([]);
  });
});
