import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Slice 4 (migration 1): area_key accepts 'program' and the name «Programa» receives it;
// the slice 1 lock holds for the new base team.
const id = (n: number) =>
  `95000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const LOCKED = /Base team is locked/;
async function boot(only: (f: string) => boolean) {
  const db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    if (only(f))
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  return db;
}
async function actor(db: PGlite, n: number | null, sql: string) {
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
}

describe("program as a base area (all migrations)", () => {
  let db: PGlite;
  const org = id(100),
    other = id(101),
    program = id(200),
    music = id(201),
    common = id(202);
  const admin = 1,
    programResp = 2,
    programCollab = 3,
    musicResp = 4,
    production = 5,
    outsider = 7,
    commonResp = 8;
  const save = (user: number, special: string | null, areas: unknown[] = []) =>
    `select public.save_member_access('${org}','${id(user)}',null,${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`;
  const team = async (teamId: string) =>
    (
      await db.query<{
        name: string;
        active: boolean;
        area_key: string | null;
      }>(`select name,active,area_key from public.teams where id='${teamId}'`)
    ).rows[0];
  beforeAll(async () => {
    db = await boot((f) => f < PRODUCTION_CLEANUP);
    const users = [1, 2, 3, 4, 5, 6, 8];
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','program-area'),('${other}','Otra','program-other');
 insert into auth.users(id) values ${[...users, 7].map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${other}','${id(outsider)}','approved');
 insert into public.teams(id,org_id,name) values('${program}','${org}','Programa'),('${music}','${org}','Música'),('${common}','${org}','Bienvenida');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null),('${other}','${id(outsider)}','administer',null);`);
    const as = (n: number, sql: string) => actor(db, n, sql);
    await as(
      admin,
      save(programResp, null, [{ team: program, level: "responsible" }]),
    );
    await as(
      admin,
      save(programCollab, null, [{ team: program, level: "collaborator" }]),
    );
    await as(
      admin,
      save(musicResp, null, [{ team: music, level: "responsible" }]),
    );
    await as(admin, save(production, "production"));
    await as(
      admin,
      save(commonResp, null, [{ team: common, level: "responsible" }]),
    );
  });
  afterAll(async () => await db.close());
  describe("area_key vocabulary", () => {
    it("keeps the four standard names and returns null for others", async () => {
      const names = [
        "Música",
        " MUSICA ",
        "Sonido",
        "Stream",
        "Multimedia",
        "Bienvenida",
        "",
      ];
      const r = await db.query<{ k: string | null }>(
        `select private.area_key_for(n) as k from unnest(array[${names.map((n) => `'${n}'`).join(",")}]) with ordinality t(n,o) order by o`,
      );
      expect(r.rows.map((x) => x.k)).toEqual([
        "music",
        "music",
        "sound",
        "stream",
        "multimedia",
        null,
        null,
      ]);
    });
    it("maps Programa by normalized name (case, accents, spaces)", async () => {
      const names = ["Programa", "  PROGRAMA ", "Prográma", "pro  grama"];
      const r = await db.query<{ k: string | null }>(
        `select private.area_key_for(n) as k from unnest(array[${names.map((n) => `'${n}'`).join(",")}]) with ordinality t(n,o) order by o`,
      );
      expect(r.rows.map((x) => x.k)).toEqual([
        "program",
        "program",
        "program",
        null,
      ]);
    });
    it("accepts 'program' in the check and rejects unknown keys", async () => {
      const t = id(250);
      await db.exec(
        `insert into public.teams(id,org_id,name,area_key) values('${t}','${other}','Algo','program')`,
      );
      expect((await team(t)).area_key).toBe("program");
      await expect(
        db.exec(
          `insert into public.teams(org_id,name,area_key) values('${other}','Raro','nonsense')`,
        ),
      ).rejects.toThrow(/teams_area_key_check|check constraint/);
      await db.exec(`delete from public.teams where id='${t}'`);
    });
    it("gives a new Programa team its key once per organization", async () => {
      expect((await team(program)).area_key).toBe("program");
      const dup = id(251);
      await db.exec(
        `insert into public.teams(id,org_id,name) values('${dup}','${org}','programa')`,
      );
      expect((await team(dup)).area_key).toBeNull();
      await db.exec(`delete from public.teams where id='${dup}'`);
    });
  });

  describe("the lock of slice 1 holds for Programa", () => {
    it("blocks rename, archive, re-key and delete for Responsable and Admin", async () => {
      for (const who of [programResp, admin])
        for (const set of [
          "name='Otro'",
          "active=false",
          "area_key='music'",
          "area_key=null",
        ])
          await expect(
            actor(
              db,
              who,
              `update public.teams set ${set} where id='${program}'`,
            ),
          ).rejects.toThrow(LOCKED);
      for (const who of [programResp, admin])
        await expect(
          actor(db, who, `delete from public.teams where id='${program}'`),
        ).rejects.toThrow(LOCKED);
      expect(await team(program)).toEqual({
        name: "Programa",
        active: true,
        area_key: "program",
      });
    });
  });
});
