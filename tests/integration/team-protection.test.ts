import { beforeAll, afterAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// Slice 1 (security): base teams (those with an area_key) are locked, area_key is
// assigned only by Admin and only once, and team_memberships records who added whom.
let db: PGlite;
const id = (n: number) =>
  `94000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  media = id(200),
  sound = id(201),
  welcome = id(202),
  closing = id(203),
  cleaning = id(204);
const admin = 1,
  mediaResp = 2,
  commonResp = 3,
  editRoles = 4,
  soundResp = 5;
const personA = id(300),
  personB = id(301);
const LOCKED = /Base team is locked/;

async function actor(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec("reset role");
  }
}
const save = (user: number, areas: { team: string; level: string }[] = []) =>
  `select public.save_member_access('${org}','${id(user)}',null,null,'${JSON.stringify(areas)}'::jsonb)`;
const team = async (teamId: string) =>
  (
    await db.query<{ name: string; active: boolean; area_key: string | null }>(
      `select name,active,area_key from public.teams where id='${teamId}'`,
    )
  ).rows[0];
const updateTeam = (teamId: string, set: string) =>
  `update public.teams set ${set} where id='${teamId}'`;
const insertMember = (teamId: string, person: string, extra = "") =>
  `insert into public.team_memberships(org_id,team_id,person_id${extra ? ",added_by" : ""}) values('${org}','${teamId}','${person}'${extra ? `,'${extra}'` : ""})`;
const membership = async (teamId: string, person: string) =>
  (
    await db.query<{ added_by: string | null; added_at: string | null }>(
      `select added_by,added_at from public.team_memberships where team_id='${teamId}' and person_id='${person}'`,
    )
  ).rows[0];

beforeAll(async () => {
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  const users = [1, 2, 3, 4, 5];
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','team-protection');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.teams(id,org_id,name) values('${media}','${org}','Multimedia'),('${sound}','${org}','Sonido'),('${welcome}','${org}','Bienvenida'),('${closing}','${org}','Cierre'),('${cleaning}','${org}','Limpieza');
 insert into public.people(id,org_id,first_name,last_name) values('${personA}','${org}','Ana','Prueba'),('${personB}','${org}','Beto','Prueba');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
  ('${org}','${id(admin)}','administer',null),('${org}','${id(editRoles)}','edit_roles',null),('${org}','${id(editRoles)}','read_agenda',null);`);
  await actor(admin, save(mediaResp, [{ team: media, level: "responsible" }]));
  await actor(admin, save(soundResp, [{ team: sound, level: "responsible" }]));
  await actor(
    admin,
    save(commonResp, [
      { team: welcome, level: "responsible" },
      { team: closing, level: "responsible" },
    ]),
  );
});
afterAll(async () => await db.close());

describe("area_key assignment by name", () => {
  it("gives standard names their key and leaves common teams without one", async () => {
    expect((await team(media)).area_key).toBe("multimedia");
    expect((await team(sound)).area_key).toBe("sound");
    expect((await team(welcome)).area_key).toBeNull();
    expect((await team(closing)).area_key).toBeNull();
  });
});

describe("a Responsable cannot change their base team", () => {
  it("cannot change area_key, name or active", async () => {
    for (const set of [
      "area_key=null",
      "area_key='music'",
      "name='Renombrado'",
      "active=false",
    ])
      await expect(actor(mediaResp, updateTeam(media, set))).rejects.toThrow(
        LOCKED,
      );
    expect(await team(media)).toEqual({
      name: "Multimedia",
      active: true,
      area_key: "multimedia",
    });
  });
  it("cannot delete it", async () => {
    await expect(
      actor(mediaResp, `delete from public.teams where id='${media}'`),
    ).rejects.toThrow(LOCKED);
    expect((await team(media)).name).toBe("Multimedia");
  });
});

describe("Admin cannot break a base team either", () => {
  it("cannot rename, archive, change area_key or delete it", async () => {
    for (const set of [
      "name='Renombrado'",
      "active=false",
      "area_key='music'",
      "area_key=null",
    ])
      await expect(actor(admin, updateTeam(sound, set))).rejects.toThrow(
        LOCKED,
      );
    await expect(
      actor(admin, `delete from public.teams where id='${sound}'`),
    ).rejects.toThrow(LOCKED);
    expect(await team(sound)).toEqual({
      name: "Sonido",
      active: true,
      area_key: "sound",
    });
  });
});

describe("area_key on a common team", () => {
  it("is assigned only by Admin, and only once", async () => {
    for (const who of [commonResp, editRoles])
      await expect(
        actor(who, updateTeam(welcome, "area_key='stream'")),
      ).rejects.toThrow(LOCKED);
    expect((await team(welcome)).area_key).toBeNull();

    await actor(admin, updateTeam(welcome, "area_key='stream'"));
    expect((await team(welcome)).area_key).toBe("stream");

    // Once set it is immutable for everyone, and the team is now a base team.
    await expect(
      actor(admin, updateTeam(welcome, "area_key='music'")),
    ).rejects.toThrow(LOCKED);
    await expect(
      actor(admin, updateTeam(welcome, "area_key=null")),
    ).rejects.toThrow(LOCKED);
    await expect(
      actor(commonResp, updateTeam(welcome, "name='Otro'")),
    ).rejects.toThrow(LOCKED);
    expect(await team(welcome)).toEqual({
      name: "Bienvenida",
      active: true,
      area_key: "stream",
    });
  });
});

describe("insert with a foreign area_key", () => {
  it("is refused for edit_roles holders who are not Admin, but standard names still get their key", async () => {
    await expect(
      actor(
        editRoles,
        `insert into public.teams(org_id,name,area_key) values('${org}','Intruso','music')`,
      ),
    ).rejects.toThrow(LOCKED);
    expect(
      (await db.query(`select 1 from public.teams where name='Intruso'`)).rows,
    ).toHaveLength(0);

    await actor(
      editRoles,
      `insert into public.teams(org_id,name) values('${org}','Música')`,
    );
    const r = await db.query<{ area_key: string | null }>(
      `select area_key from public.teams where name='Música'`,
    );
    expect(r.rows[0].area_key).toBe("music");
  });
  it("does not block Admin: only the unique index refuses a repeated key", async () => {
    // 'stream' already belongs to Bienvenida, so the error must come from the
    // unique index, not from the guard.
    await expect(
      actor(
        admin,
        `insert into public.teams(org_id,name,area_key) values('${org}','Transmisión','stream')`,
      ),
    ).rejects.toThrow(/duplicate key|teams_area_key_idx/);
  });
});

describe("common teams keep working as before", () => {
  it("lets their Responsable rename them, and Admin archive and delete a common team", async () => {
    await actor(commonResp, updateTeam(closing, "name='Cierre del culto'"));
    // Owner decision 30/12/2026: with a Responsable, only Admin archives it.
    await expect(
      actor(commonResp, updateTeam(closing, "active=false")),
    ).rejects.toThrow(/Led team is locked/);
    await actor(admin, updateTeam(closing, "active=false"));
    expect(await team(closing)).toEqual({
      name: "Cierre del culto",
      active: false,
      area_key: null,
    });
    // No grants point at Limpieza, so the foreign keys do not get in the way.
    await actor(admin, `delete from public.teams where id='${cleaning}'`);
    expect(
      (await db.query(`select 1 from public.teams where id='${cleaning}'`))
        .rows,
    ).toHaveLength(0);
  });
});

describe("system context", () => {
  it("can update a base team (no JWT, superuser role)", async () => {
    await db.exec(`select set_config('request.jwt.claim.sub','',false)`);
    await db.exec(updateTeam(sound, "name='Sonido y luces'"));
    await db.exec(updateTeam(sound, "active=false"));
    expect(await team(sound)).toEqual({
      name: "Sonido y luces",
      active: false,
      area_key: "sound",
    });
    await db.exec(updateTeam(sound, "name='Sonido', active=true"));
    expect(await team(sound)).toEqual({
      name: "Sonido",
      active: true,
      area_key: "sound",
    });
  });
});

describe("team_memberships records who added whom", () => {
  it("forces added_by to the caller and stamps added_at", async () => {
    await actor(mediaResp, insertMember(media, personA, id(admin)));
    const row = await membership(media, personA);
    expect(row.added_by).toBe(id(mediaResp));
    expect(row.added_at).not.toBeNull();
  });
  it("leaves added_by null for system inserts", async () => {
    await db.exec(`select set_config('request.jwt.claim.sub','',false)`);
    await db.exec(insertMember(media, personB));
    const row = await membership(media, personB);
    expect(row.added_by).toBeNull();
    expect(row.added_at).not.toBeNull();
  });
  it("lets the Responsable add people only to their own team", async () => {
    await expect(
      actor(mediaResp, insertMember(sound, personA)),
    ).rejects.toThrow(/row-level security/);
    expect(await membership(sound, personA)).toBeUndefined();
  });
});

describe("team_memberships audit columns survive an UPDATE", () => {
  const rewrite = (set: string) =>
    `update public.team_memberships set ${set} where team_id='${media}' and person_id='${personA}'`;
  it("keeps added_by and added_at when an API caller rewrites them", async () => {
    const before = await membership(media, personA);
    await actor(
      mediaResp,
      rewrite(`added_by='${id(admin)}', added_at='2000-01-01T00:00:00Z'`),
    );
    expect(await membership(media, personA)).toEqual(before);
    await actor(mediaResp, rewrite("added_by=null, added_at=null"));
    expect(await membership(media, personA)).toEqual(before);
  });
  it("lets system context change them", async () => {
    await db.exec(`select set_config('request.jwt.claim.sub','',false)`);
    await db.exec(
      rewrite(`added_by='${id(admin)}', added_at='2000-01-01T00:00:00Z'`),
    );
    const row = await membership(media, personA);
    expect(row.added_by).toBe(id(admin));
    expect(new Date(row.added_at as string).getUTCFullYear()).toBe(2000);
  });
});
