import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// U3: the area Responsable adds, changes (Colabora) and removes people
// who already have an account. No accounts, no responsables, no other areas.
let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  media = id(200),
  sound = id(201);
const admin = 1,
  resp = 2,
  collab = 3,
  prod = 4,
  candidate = 5,
  pending = 6,
  suspended = 7,
  foreignMember = 8,
  soundResp = 9,
  otherResp = 10,
  foreignAdmin = 11;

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
const save = (
  user: number,
  special: string | null,
  areas: { team: string; level: string }[] = [],
) =>
  `select public.save_member_access('${org}','${id(user)}',null,${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`;
const setMember = (team: string, user: number, level: string) =>
  `select public.save_area_member('${team}','${id(user)}','${level}')`;
const removeMember = (team: string, user: number) =>
  `select public.remove_area_member('${team}','${id(user)}')`;
const level = async (user: number, team = media) =>
  (
    await db.query<{ level: string }>(
      `select level from public.area_roles where user_id='${id(user)}' and team_id='${team}'`,
    )
  ).rows[0]?.level ?? null;
const grantCount = async () =>
  (
    await db.query<{ n: number }>(
      `select count(*)::int n from public.permission_grants`,
    )
  ).rows[0].n;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  // Historical window: Producción cannot exist after the cleanup migration.
  for (const f of readdirSync("supabase/migrations").sort())
    if (f < PRODUCTION_CLEANUP)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  const users = Array.from({ length: 11 }, (_, i) => i + 1);
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','team-demo'),('${otherOrg}','Otra','team-otra');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now() where user_id not in ('${id(pending)}');
 update public.profiles set display_name='Candidata' where user_id='${id(candidate)}';
 insert into public.memberships(org_id,user_id,status) values
  ${[admin, resp, collab, prod, candidate, soundResp, otherResp].map((n) => `('${org}','${id(n)}','approved')`).join(",")},
  ('${org}','${id(pending)}','pending'),('${org}','${id(suspended)}','suspended'),
  ('${otherOrg}','${id(foreignMember)}','approved'),('${otherOrg}','${id(foreignAdmin)}','approved');
 insert into public.teams(id,org_id,name) values('${media}','${org}','Multimedia'),('${sound}','${org}','Sonido');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
  ('${org}','${id(admin)}','administer',null),('${otherOrg}','${id(foreignAdmin)}','administer',null);`);
  await actor(admin, save(resp, null, [{ team: media, level: "responsible" }]));
  await actor(
    admin,
    save(otherResp, null, [{ team: media, level: "responsible" }]),
  );
  await actor(
    admin,
    save(collab, null, [{ team: media, level: "collaborator" }]),
  );
  await actor(admin, save(prod, "production"));
  await actor(
    admin,
    save(soundResp, null, [{ team: sound, level: "responsible" }]),
  );
});
afterAll(async () => await db.close());

describe("who manages the team", () => {
  it("lets the area Responsable add, change and remove people with an account", async () => {
    const before = await grantCount();
    await expect(
      actor(resp, setMember(media, candidate, "viewer")),
    ).rejects.toThrow(/Invalid level/);
    await actor(resp, setMember(media, candidate, "collaborator"));
    expect(await level(candidate)).toBe("collaborator");
    // Colabora add no permissions of their own.
    expect(await grantCount()).toBe(before);
    await actor(resp, removeMember(media, candidate));
    expect(await level(candidate)).toBeNull();
  });
  it("records who granted it", async () => {
    await actor(resp, setMember(media, candidate, "collaborator"));
    const r = await db.query<{ granted_by: string }>(
      `select granted_by from public.area_roles where user_id='${id(candidate)}' and team_id='${media}'`,
    );
    expect(r.rows[0].granted_by).toBe(id(resp));
    await actor(resp, removeMember(media, candidate));
  });
  it("lets Admin manage any area through the same functions", async () => {
    await actor(admin, setMember(sound, candidate, "collaborator"));
    expect(await level(candidate, sound)).toBe("collaborator");
    await actor(admin, removeMember(sound, candidate));
  });
  it("rejects Colabora, Solo ve, Producción, other areas' Responsables, outsiders, other orgs and anon", async () => {
    for (const who of [collab, prod, soundResp, candidate, foreignAdmin])
      await expect(
        actor(who, setMember(media, candidate, "collaborator")),
      ).rejects.toThrow(/Forbidden/);
    for (const who of [collab, prod, soundResp, foreignAdmin])
      await expect(actor(who, removeMember(media, collab))).rejects.toThrow(
        /Forbidden/,
      );
    await expect(
      actor(null, setMember(media, candidate, "collaborator")),
    ).rejects.toThrow();
    expect(await level(collab)).toBe("collaborator");
  });
  it("blocks direct writes to area_roles for every API role", async () => {
    for (const who of [admin, resp, null])
      await expect(
        actor(
          who,
          `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(candidate)}','${media}','collaborator')`,
        ),
      ).rejects.toThrow();
  });
});

describe("what the Responsable cannot do", () => {
  it("cannot name responsables", async () => {
    await expect(
      actor(resp, setMember(media, candidate, "responsible")),
    ).rejects.toThrow(/Invalid/);
    await expect(
      actor(resp, setMember(media, collab, "responsible")),
    ).rejects.toThrow(/Invalid/);
    await expect(
      actor(resp, setMember(media, candidate, "nope")),
    ).rejects.toThrow(/Invalid/);
  });
  it("cannot change or remove a Responsable, itself included", async () => {
    await expect(
      actor(resp, setMember(media, otherResp, "collaborator")),
    ).rejects.toThrow(/Forbidden/);
    await expect(actor(resp, removeMember(media, otherResp))).rejects.toThrow(
      /Forbidden/,
    );
    await expect(
      actor(resp, setMember(media, resp, "collaborator")),
    ).rejects.toThrow(/Forbidden/);
    expect(await level(resp)).toBe("responsible");
    expect(await level(otherResp)).toBe("responsible");
  });
  it("cannot add accounts: pending, suspended, other-org users and non-members are refused", async () => {
    for (const who of [pending, suspended, foreignMember])
      await expect(
        actor(resp, setMember(media, who, "collaborator")),
      ).rejects.toThrow(/Invalid|Forbidden/);
    await expect(
      actor(
        resp,
        `select public.save_area_member('${media}','${id(999)}','viewer')`,
      ),
    ).rejects.toThrow(/Invalid|Forbidden/);
  });
  it("cannot reach another area or touch special roles", async () => {
    await expect(
      actor(resp, setMember(sound, candidate, "collaborator")),
    ).rejects.toThrow(/Forbidden/);
    await actor(resp, setMember(media, prod, "collaborator"));
    const sr = await db.query(
      `select role from public.special_roles where user_id='${id(prod)}'`,
    );
    expect(sr.rows).toEqual([{ role: "production" }]);
    await actor(resp, removeMember(media, prod));
  });
});

describe("listing the team", () => {
  it("shows members and addable accounts to the Responsable only", async () => {
    const { rows } = await actor(
      resp,
      `select public.list_area_team('${media}') as r`,
    );
    const r = rows[0].r as {
      members: { userId: string; level: string }[];
      candidates: { userId: string; name: string }[];
    };
    expect(r.members.map((m) => m.userId).sort()).toEqual(
      [resp, otherResp, collab].map(id).sort(),
    );
    const names = r.candidates.map((c) => c.userId);
    expect(names).toContain(id(candidate));
    for (const hidden of [pending, suspended, foreignMember, collab])
      expect(names).not.toContain(id(hidden));
    for (const who of [collab, prod, soundResp, foreignAdmin, candidate])
      await expect(
        actor(who, `select public.list_area_team('${media}')`),
      ).rejects.toThrow(/Forbidden/);
    await expect(
      actor(null, `select public.list_area_team('${media}')`),
    ).rejects.toThrow();
  });
});
