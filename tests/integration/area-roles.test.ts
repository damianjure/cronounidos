import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
const mocks = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: mocks.access }));
import Reports from "../../src/app/(interno)/administracion/reportes/page";

// U1 — area roles per person + special role, assigned only by Admin through
// public.save_member_access. Derived grants never touch manual/legacy grants.
let db: PGlite;
const id = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  music = id(200),
  sound = id(201),
  foreignTeam = id(202),
  person = id(300),
  foreignPerson = id(301);
// users: 1 admin, 2 responsible-of-music, 3 pending, 4 plain member,
// 5 production, 6 foreign-org admin, 7 foreign-org member
const admin = 1,
  resp = 2,
  pending = 3,
  plain = 4,
  prod = 5,
  foreignAdmin = 6,
  foreignMember = 7;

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
  p = "null",
  o = org,
) =>
  `select public.save_member_access('${o}','${id(user)}',${p},${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`;
const can = (user: number, perm: string, team?: string) =>
  actor(
    user,
    `select public.has_permission('${org}','${perm}'${team ? `,'${team}'` : ""}) as ok`,
  ).then((r) => r.rows[0].ok);
const grantsOf = async (user: number) =>
  (
    await db.query<{
      permission: string;
      team_id: string | null;
      source: string | null;
    }>(
      `select permission::text,team_id,source from public.permission_grants where subject_user_id='${id(user)}' order by 1,2`,
    )
  ).rows;

// `stopBefore` rehearses a database from before the Producción cleanup.
async function boot(stopBefore?: string) {
  const db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    if (!stopBefore || f < stopBefore)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','areas-demo'),('${otherOrg}','Otra','areas-otra');
 insert into auth.users(id) values ${[1, 2, 3, 4, 5, 6, 7].map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now() where user_id<>'${id(pending)}';
 insert into public.memberships(org_id,user_id,status) values
  ${[admin, resp, plain, prod].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${org}','${id(pending)}','pending'),
  ('${otherOrg}','${id(foreignAdmin)}','approved'),('${otherOrg}','${id(foreignMember)}','approved');
 insert into public.teams(id,org_id,name) values('${music}','${org}','Música'),('${sound}','${org}','Sonido'),('${foreignTeam}','${otherOrg}','Otra');
 insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Ana','Demo'),('${foreignPerson}','${otherOrg}','Otra','Persona');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
  ('${org}','${id(admin)}','administer',null),
  ('${otherOrg}','${id(foreignAdmin)}','administer',null),
  ('${org}','${id(plain)}','read_people',null),
  ('${org}','${id(plain)}','assign','${sound}');`);
  return db;
}
beforeAll(async () => {
  db = await boot();
});
afterAll(async () => await db.close());

describe("who can assign", () => {
  it("rejects non-admins, including a Responsable and an account without roles", async () => {
    await actor(
      admin,
      save(resp, null, [{ team: music, level: "responsible" }]),
    );
    // `prod` is the former Producción account: the role is retired, so it is
    // a plain member and must stay unable to assign.
    for (const who of [resp, prod, plain]) {
      await expect(
        actor(who, save(plain, null, [{ team: music, level: "collaborator" }])),
      ).rejects.toThrow(/Forbidden/);
      await expect(actor(who, save(who, "admin"))).rejects.toThrow(/Forbidden/);
      // The retired role is not a way around the Admin check either.
      await expect(actor(who, save(who, "production"))).rejects.toThrow(
        /Forbidden/,
      );
    }
  });
  it("refuses to save the retired Producción, even for Admin, and changes nothing", async () => {
    const before = JSON.stringify(await grantsOf(prod));
    await expect(actor(admin, save(prod, "production"))).rejects.toThrow(
      /special_roles_role_check/,
    );
    expect(JSON.stringify(await grantsOf(prod))).toBe(before);
    expect(
      (
        await db.query(
          `select 1 from public.special_roles where role='production'`,
        )
      ).rows,
    ).toHaveLength(0);
    for (const p of ["plan", "assign", "operate_live", "administer"])
      expect(await can(prod, p)).toBe(false);
  });
  it("blocks direct writes to the role tables for every API role", async () => {
    for (const who of [admin, resp, null]) {
      await expect(
        actor(
          who,
          `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(plain)}','${music}','responsible')`,
        ),
      ).rejects.toThrow();
      await expect(
        actor(
          who,
          `insert into public.special_roles(org_id,user_id,role) values('${org}','${id(plain)}','admin')`,
        ),
      ).rejects.toThrow();
    }
    await expect(
      actor(admin, "delete from public.area_roles"),
    ).rejects.toThrow();
  });
  it("gives anon nothing", async () => {
    await expect(actor(null, save(plain, "admin"))).rejects.toThrow();
    await expect(
      actor(null, "select * from public.area_roles"),
    ).rejects.toThrow();
    await expect(
      actor(null, "select * from public.special_roles"),
    ).rejects.toThrow();
  });
});

describe("role to grant mapping", () => {
  it("Responsable gets the team-scoped leader preset and nothing org-wide", async () => {
    expect(await can(resp, "assign", music)).toBe(true);
    expect(await can(resp, "edit_roles", music)).toBe(true);
    expect(await can(resp, "assign", sound)).toBe(false);
    expect(await can(resp, "assign")).toBe(false);
    expect(await can(resp, "plan")).toBe(false);
    expect(await can(resp, "administer")).toBe(false);
  });
  it("Integrante adds no powers beyond reading the agenda (A27)", async () => {
    await actor(
      admin,
      save(plain, null, [{ team: music, level: "collaborator" }]),
    );
    expect(await can(plain, "assign", music)).toBe(false);
    expect(await can(plain, "confirm", music)).toBe(false);
    expect(await can(plain, "read_content", music)).toBe(false);
    expect(await can(plain, "read_agenda")).toBe(true);
  });
  it("Admin can do everything without Producción", async () => {
    await actor(admin, save(admin, "admin"));
    for (const p of ["administer", "plan", "operate_live", "manage_contacts"])
      expect(await can(admin, p)).toBe(true);
    expect(
      (
        await db.query(
          `select 1 from public.special_roles where user_id='${id(admin)}' and role='production'`,
        )
      ).rows,
    ).toHaveLength(0);
  });
  it("Consulta adds no grants", async () => {
    await actor(admin, save(plain, "consulta"));
    expect(await can(plain, "plan")).toBe(false);
    expect(await can(plain, "read_agenda")).toBe(true);
  });
});

describe("existing access is preserved", () => {
  it("never removes manual grants, even when roles are replaced or cleared", async () => {
    const before = (await grantsOf(plain)).filter((g) => g.source === null);
    expect(before.map((g) => g.permission)).toEqual(
      expect.arrayContaining(["read_people", "assign"]),
    );
    await actor(
      admin,
      save(plain, "consulta", [{ team: music, level: "responsible" }]),
    );
    await actor(admin, save(plain, null, []));
    const after = (await grantsOf(plain)).filter((g) => g.source === null);
    expect(after).toEqual(before);
    expect((await grantsOf(plain)).filter((g) => g.source !== null)).toEqual(
      [],
    );
    expect(await can(plain, "plan")).toBe(false);
  });
  it("does not claim a pre-existing manual grant as derived", async () => {
    // plain holds a manual read_people (org-wide): Admin also wants it.
    await actor(admin, save(plain, "admin"));
    await actor(admin, save(plain, null));
    expect(await can(plain, "read_people")).toBe(true);
    expect(await can(plain, "administer")).toBe(false);
  });
  it("keeps private.can semantics for callers", async () => {
    const { rows } = await db.query<{ def: string }>(
      `select pg_get_functiondef('private.can(uuid,public.permission_action,uuid)'::regprocedure) as def`,
    );
    expect(String(rows[0].def)).not.toMatch(/area_roles|special_roles/);
  });
});

describe("approval, person link and validation", () => {
  it("approves a pending account and links the person atomically", async () => {
    await actor(
      admin,
      save(
        pending,
        null,
        [{ team: sound, level: "collaborator" }],
        `'${person}'`,
      ),
    );
    const m = await db.query(
      `select m.status::text status,p.person_id,p.approved_at is not null as approved from public.memberships m join public.profiles p using(user_id) where m.user_id='${id(pending)}'`,
    );
    expect(m.rows[0]).toMatchObject({
      status: "approved",
      person_id: person,
      approved: true,
    });
  });
  it("rejects a team or person of another organization and bad levels", async () => {
    await expect(
      actor(
        admin,
        save(plain, null, [{ team: foreignTeam, level: "responsible" }]),
      ),
    ).rejects.toThrow(/Invalid team/);
    await expect(
      actor(admin, save(plain, null, [], `'${foreignPerson}'`)),
    ).rejects.toThrow(/Invalid person/);
    await expect(
      actor(admin, save(plain, null, [{ team: music, level: "boss" }])),
    ).rejects.toThrow(/Invalid level/);
    await expect(actor(admin, save(plain, "pastor"))).rejects.toThrow(
      /Invalid special role/,
    );
    await expect(
      actor(
        admin,
        save(plain, null, [
          { team: music, level: "collaborator" },
          { team: music, level: "responsible" },
        ]),
      ),
    ).rejects.toThrow(/Duplicate/);
  });
  it("is isolated across organizations", async () => {
    await expect(
      actor(foreignAdmin, save(plain, "production")),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      actor(admin, save(foreignMember, null, [], "null", org)),
    ).rejects.toThrow(/Membership required/);
    await expect(
      actor(admin, save(foreignMember, "admin", [], "null", otherOrg)),
    ).rejects.toThrow(/Forbidden/);
  });
  it("cannot remove the caller's own Admin or touch a suspended account", async () => {
    await actor(admin, save(admin, "admin"));
    await expect(actor(admin, save(admin, null))).rejects.toThrow(/own admin/);
    await db.exec(
      `update public.memberships set status='suspended' where user_id='${id(plain)}'`,
    );
    await expect(actor(admin, save(plain, "production"))).rejects.toThrow(
      /Suspended/,
    );
    await db.exec(
      `update public.memberships set status='approved' where user_id='${id(plain)}'`,
    );
  });
});

describe("visibility of role rows", () => {
  it("shows a person their own roles and Admin all of them; others see nothing", async () => {
    expect(
      (await actor(resp, "select * from public.area_roles")).rows.map(
        (r) => r.user_id,
      ),
    ).toEqual([id(resp)]);
    expect(
      (await actor(admin, "select * from public.area_roles")).rows.length,
    ).toBeGreaterThan(1);
    expect(
      (await actor(foreignAdmin, "select * from public.area_roles")).rows,
    ).toHaveLength(0);
    expect(
      (await actor(foreignMember, "select * from public.special_roles")).rows,
    ).toHaveLength(0);
  });
});

async function assertSharedAdminDenial(role: {
  label: string;
  special: string | null;
  areas: { team: string; level: string }[];
}) {
  await actor(admin, save(plain, role.special, role.areas));
  mocks.access.mockResolvedValue({
    state: "approved",
    orgId: org,
    client: {
      rpc: async (name: string, args: { p_permission: string }) => {
        expect(name).toBe("has_permission");
        const allowed = await can(plain, args.p_permission);
        expect(allowed).toBe(false);
        return { data: allowed, error: null };
      },
    },
  });
  // Owner decision 4 (04/11/2026): no permission is always Next's 404.
  await expect(Reports({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "NEXT_HTTP_ERROR_FALLBACK;404",
  );
}

describe("shared access 404 for actual roles", () => {
  it("Consulta receives the shared Administration 404", async () => {
    await assertSharedAdminDenial({
      label: "Consulta",
      special: "consulta",
      areas: [],
    });
  });
  it("Integrante receives the shared Administration 404", async () => {
    await assertSharedAdminDenial({
      label: "Integrante",
      special: null,
      areas: [{ team: music, level: "collaborator" }],
    });
  });
});

describe("R-2: the local fixture roles", () => {
  const load = async () => {
    const { fixtureRoles } =
      await import("../../scripts/fixtures/local-roles-data.mjs");
    return fixtureRoles(music) as {
      key: string;
      approve?: boolean;
      special?: string | null;
      areas?: { team: string; level: string }[];
    }[];
  };
  it("every role of scripts/fixtures/local-roles.mjs is accepted by save_member_access and none is the retired Producción", async () => {
    const roles = await load();
    expect(roles.map((r) => r.key)).toContain("solo-ve");
    expect(roles.some((r) => r.special === "production")).toBe(false);
    for (const r of roles.filter((x) => x.approve !== false))
      await actor(admin, save(plain, r.special ?? null, r.areas ?? []));
    // Nobody keeps the retired «viewer» level.
    expect(
      roles
        .flatMap((r) => r.areas ?? [])
        .every((a) => ["responsible", "collaborator"].includes(a.level)),
    ).toBe(true);
  });
});

// Producción, as it behaved until 20261215090000_production_cleanup.sql. These
// cases rehearse a database that still holds the role (the cleanup aborts
// instead of touching one); they do not describe what a cleaned database does.
describe("historical Producción (migrations before the cleanup)", () => {
  let current: PGlite;
  beforeAll(async () => {
    current = db;
    db = await boot(PRODUCTION_CLEANUP);
    await actor(admin, save(prod, "production"));
    // Same baseline the current-role cases reach: approval leaves a manual read_agenda.
    await actor(admin, save(plain, null, []));
  });
  afterAll(async () => {
    await db.close();
    db = current;
  });

  it("Producción can plan and conduct but not manage contacts or administer", async () => {
    for (const p of [
      "plan",
      "assign",
      "operate_live",
      "read_content",
      "read_people",
    ])
      expect(await can(prod, p)).toBe(true);
    for (const p of ["manage_contacts", "administer"])
      expect(await can(prod, p)).toBe(false);
  });
  it("never removes manual grants when Producción and a Responsable role are replaced or cleared", async () => {
    const before = (await grantsOf(plain)).filter((g) => g.source === null);
    expect(before.map((g) => g.permission)).toEqual(
      expect.arrayContaining(["read_people", "assign"]),
    );
    await actor(
      admin,
      save(plain, "production", [{ team: music, level: "responsible" }]),
    );
    await actor(admin, save(plain, null, []));
    const after = (await grantsOf(plain)).filter((g) => g.source === null);
    expect(after).toEqual(before);
    expect((await grantsOf(plain)).filter((g) => g.source !== null)).toEqual(
      [],
    );
    expect(await can(plain, "plan")).toBe(false);
  });
  it("does not claim a pre-existing manual grant as derived", async () => {
    await actor(admin, save(plain, "production"));
    await actor(admin, save(plain, null));
    expect(await can(plain, "read_people")).toBe(true);
  });
  it("Producción received the shared Administration 404", async () => {
    await assertSharedAdminDenial({
      label: "Producción",
      special: "production",
      areas: [],
    });
  });
  it("save_member_access still accepted production before the cleanup", async () => {
    await actor(admin, save(plain, "production", []));
    expect(
      (
        await db.query(
          `select role from public.special_roles where user_id='${id(plain)}'`,
        )
      ).rows,
    ).toEqual([{ role: "production" }]);
  });
});
