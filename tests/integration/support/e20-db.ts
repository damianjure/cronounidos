import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./migrated-db";

// Base común de las pruebas de E20: reproduce todas las migraciones sobre PGlite
// con datos ficticios. Usuarios: 1 Administración, 2 Responsable de Programa
// (plan), 3 Integrante de Programa (edita), 4 Ana (Sonido), 5 Responsable de
// Sonido, 6 Beto (Alabanza), 7 otra organización, 8 Integrante sin relación,
// 9 Responsable de Alabanza, 10 Cris (Sonido, no trabajó).
export const id = (n: number) =>
  `e2000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const ids = {
  org: id(100),
  otherOrg: id(101),
  sonido: id(200),
  alabanza: id(201),
  media: id(202),
  role: id(210),
  ana: id(400),
  beto: id(401),
  cris: id(402),
  sinCuenta: id(403),
  meeting: id(300),
  meeting2: id(301),
};

const PRELUDE = `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`;

/**
 * Base con las migraciones (todas, o las que acepte `include`) y sin datos.
 * Sale del volcado compartido: aplicarlas en cada archivo cuesta ~40 veces más y
 * con la máquina cargada pasaba el límite de `beforeAll`. `extra` se suma al
 * arranque, antes de las migraciones.
 */
export const createDb = (include?: (file: string) => boolean, extra = "") =>
  migratedDb(PRELUDE + extra, include);

/** Base con todas las migraciones y los datos ficticios de E20. */
export async function createSeededDb() {
  const db = await migratedDb(PRELUDE);
  const { org, otherOrg, sonido, alabanza, media, role, ana, beto, cris } = ids;
  const users = [1, 2, 3, 4, 5, 6, 8, 9, 10];
  await db.exec(`
insert into public.organizations(id,name,slug) values('${org}','Iglesia Ficticia','e20-a'),('${otherOrg}','Otra','e20-b');
insert into auth.users(id) values ${[...users, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(7)}','approved');
insert into public.teams(id,org_id,name) values('${sonido}','${org}','Sonido'),('${alabanza}','${org}','Alabanza'),('${media}','${org}','Multimedia');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${sonido}','Consola');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${cris}','${org}','Cris','Ficticia'),('${ids.sinCuenta}','${org}','Sin','Cuenta');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
update public.profiles set person_id='${cris}',org_id='${org}' where user_id='${id(10)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sonido}','${ana}'),('${org}','${sonido}','${cris}'),('${org}','${alabanza}','${beto}');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
('${org}','${id(1)}','administer',null),('${org}','${id(2)}','plan',null),('${org}','${id(2)}','publish',null),
('${org}','${id(3)}','plan',null),('${org}','${id(3)}','read_content',null),('${org}','${id(3)}','read_people',null),('${org}','${id(3)}','edit_schedule',null),
('${org}','${id(4)}','read_agenda',null),('${org}','${id(5)}','assign','${sonido}'),('${org}','${id(9)}','assign','${alabanza}');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${ids.meeting}','${org}','Domingo ficticio',current_date+10,'10:00'),('${ids.meeting2}','${org}','Martes ficticio',current_date+12,'20:00');
`);
  return db;
}

export function actor(db: PGlite) {
  const as = async (n: number | null, sql: string) => {
    await db.exec(
      `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
    );
    try {
      return await db.query<Record<string, unknown>>(sql);
    } finally {
      await db.exec(
        "reset role;select set_config('request.jwt.claim.sub','',false)",
      );
    }
  };
  const outcome = (n: number | null, sql: string) =>
    as(n, sql).then(
      () => "ALLOWED",
      (e: Error) => e.message,
    );
  return { as, outcome };
}
