import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  music = id(200),
  sound = id(201),
  stream = id(202);
async function actor(n: number, query: string, params: unknown[] = []) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id(n)}',false)`,
  );
  try {
    return await db.query(query, params);
  } finally {
    await db.exec("reset role");
  }
}
const base = {
  firstName: "Ana",
  lastName: "Demo",
  active: true,
  email: null,
  phone: null,
};
const teams = [music, sound, stream].map((teamId) => ({ teamId, roleIds: [] }));
async function create(
  n: number,
  key: number,
  access: unknown,
  extra: object = {},
) {
  const r = await actor(
    n,
    "select public.create_directory_person($1,$2,$3) id",
    [org, id(key), JSON.stringify({ ...base, teams, access, ...extra })],
  );
  return (r.rows[0] as { id: string }).id;
}
const request = async (person: string) =>
  (
    await db.query<{ id: string }>(
      "select id from public.directory_access_requests where person_id=$1",
      [person],
    )
  ).rows[0].id;
/** Puts the invited account in the state approve_directory_access expects. */
async function invited(req: string, user: number) {
  await db.query(
    "update public.directory_access_requests set status='pending',user_id=$2 where id=$1",
    [req, id(user)],
  );
}
async function effective(user: number) {
  const q = async (sql: string) => (await db.query(sql, [id(user)])).rows;
  return {
    special: await q("select role from public.special_roles where user_id=$1"),
    pastor: await q(
      "select true as pastor from public.pastor_access where user_id=$1",
    ),
    areas: await q(
      "select team_id,level from public.area_roles where user_id=$1 order by team_id",
    ),
    grants: await q(
      "select permission,team_id,source from public.permission_grants where subject_user_id=$1 order by permission::text,team_id nulls first,source nulls first",
    ),
    status: await q("select status from public.memberships where user_id=$1"),
  };
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  const users = Array.from({ length: 18 }, (_, i) => i + 1);
  await db.exec(
    `insert into public.organizations(id,name,slug) values('${org}','Demo','access-requests');
insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now() where user_id in ('${id(1)}','${id(2)}');
insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','${n <= 2 ? "approved" : "pending"}')`).join(",")};
insert into public.teams(id,org_id,name) values('${music}','${org}','Música'),('${sound}','${org}','Sonido'),('${stream}','${org}','Stream');
insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(1)}','administer'),('${org}','${id(2)}','assign'),('${org}','${id(2)}','read_agenda');
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(2)}','${music}','responsible');`,
  );
});
afterAll(async () => await db.close());

it("stores a new request as a special role and per-team levels, with no legacy profile", async () => {
  const levels = [
    { teamId: music, level: "responsible" },
    { teamId: sound, level: "collaborator" },
    { teamId: stream, level: "collaborator" },
  ];
  const p = await create(1, 400, {
    email: "a@example.invalid",
    special: null,
    levels,
  });
  const row = (
    await db.query(
      "select requested_role,special_role,area_levels,team_id from public.directory_access_requests where person_id=$1",
      [p],
    )
  ).rows[0];
  expect(row).toEqual({
    requested_role: null,
    special_role: null,
    area_levels: levels.map((l) => ({ team: l.teamId, level: l.level })),
    team_id: null,
  });
  const admin = await create(1, 401, {
    email: null,
    special: "admin",
    levels: [],
  });
  const consulta = await create(1, 402, {
    email: null,
    special: "consulta",
    levels: [],
  });
  const rows = (
    await db.query(
      "select special_role from public.directory_access_requests where person_id in ($1,$2) order by special_role",
      [admin, consulta],
    )
  ).rows;
  expect(rows).toEqual([
    { special_role: "admin" },
    { special_role: "consulta" },
  ]);
});
it("rejects legacy profiles, production, bad shapes and levels on teams the person does not have", async () => {
  const bad: [number, unknown, RegExp][] = [
    [410, { email: null, role: "editor", teamId: null }, /Legacy access/],
    [411, { email: null, role: "planner", teamId: null }, /Legacy access/],
    [412, { email: null, role: "admin", teamId: null }, /Legacy access/],
    [
      413,
      { email: null, special: "production", levels: [] },
      /Invalid special role/,
    ],
    [
      414,
      { email: null, special: "editor", levels: [] },
      /Invalid special role/,
    ],
    [
      415,
      {
        email: null,
        special: null,
        levels: [{ teamId: music, level: "owner" }],
      },
      /Invalid level/,
    ],
    [
      416,
      {
        email: null,
        special: null,
        levels: [
          { teamId: music, level: "collaborator" },
          { teamId: music, level: "collaborator" },
        ],
      },
      /Duplicate area/,
    ],
    [
      417,
      {
        email: null,
        special: null,
        levels: [{ teamId: id(299), level: "collaborator" }],
      },
      /Level team must be a person team/,
    ],
    [418, { email: null, special: null, levels: "x" }, /Invalid levels/],
  ];
  for (const [key, access, error] of bad)
    await expect(create(1, key, access)).rejects.toThrow(error);
  await expect(
    create(
      1,
      419,
      {
        email: null,
        special: null,
        levels: [{ teamId: music, level: "responsible" }],
      },
      { teams: [] },
    ),
  ).rejects.toThrow(/Level team must be a person team/);
});
it("a Responsable cannot request any access, so cannot request Responsable", async () => {
  await expect(
    create(2, 430, {
      email: null,
      special: null,
      levels: [{ teamId: music, level: "responsible" }],
    }),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    create(2, 431, { email: null, special: null, levels: [] }),
  ).rejects.toThrow(/Forbidden/);
});
it("approving a new request equals calling save_member_access directly (levels)", async () => {
  const levels = [
    { teamId: music, level: "responsible" },
    { teamId: sound, level: "collaborator" },
    { teamId: stream, level: "collaborator" },
  ];
  const p = await create(1, 440, { email: null, special: null, levels });
  const req = await request(p);
  await invited(req, 3);
  await actor(1, "select public.approve_directory_access($1,$2)", [org, req]);
  await actor(1, "select public.save_member_access($1,$2,null,null,$3)", [
    org,
    id(4),
    JSON.stringify(levels.map((l) => ({ team: l.teamId, level: l.level }))),
  ]);
  const via = await effective(3);
  expect(via.areas).toHaveLength(3);
  expect(via.status).toEqual([{ status: "approved" }]);
  expect(via).toEqual(await effective(4));
  expect(
    (
      await db.query("select person_id from public.profiles where user_id=$1", [
        id(3),
      ])
    ).rows,
  ).toEqual([{ person_id: p }]);
  expect(
    (
      await db.query(
        "select status from public.directory_access_requests where id=$1",
        [req],
      )
    ).rows,
  ).toEqual([{ status: "approved" }]);
});
it("approves Admin and Consulta requests like save_member_access; replay is idempotent", async () => {
  for (const [key, user, special, twin] of [
    [441, 5, "admin", 15],
    [442, 6, "consulta", 16],
  ] as const) {
    const p = await create(1, key, { email: null, special, levels: [] });
    const req = await request(p);
    await invited(req, user);
    await actor(1, "select public.approve_directory_access($1,$2)", [org, req]);
    const first = await effective(user);
    await actor(1, "select public.approve_directory_access($1,$2)", [org, req]);
    expect(await effective(user)).toEqual(first);
    await actor(1, "select public.save_member_access($1,$2,null,$3,'[]')", [
      org,
      id(twin),
      special,
    ]);
    expect(first).toEqual(await effective(twin));
    // «consulta» is the legacy name of Pastor: stored in pastor_access, not as a special role.
    expect(first.special).toEqual(
      special === "consulta" ? [] : [{ role: special }],
    );
    expect(first.pastor).toHaveLength(special === "consulta" ? 1 : 0);
  }
  expect(
    (await actor(5, "select private.can($1,'administer') ok", [org])).rows,
  ).toEqual([{ ok: true }]);
  expect(
    (await actor(6, "select private.can($1,'plan') ok", [org])).rows,
  ).toEqual([{ ok: false }]);
});
it("only Admin approves: a Responsable and a planner-like assign holder are refused", async () => {
  const p = await create(1, 450, {
    email: null,
    special: null,
    levels: [{ teamId: sound, level: "collaborator" }],
  });
  const req = await request(p);
  await invited(req, 9);
  await expect(
    actor(2, "select public.approve_directory_access($1,$2)", [org, req]),
  ).rejects.toThrow(/Forbidden/);
  expect((await effective(9)).areas).toEqual([]);
});
it("refuses to overwrite an account that already has roles", async () => {
  const p = await create(1, 451, {
    email: null,
    special: null,
    levels: [{ teamId: sound, level: "collaborator" }],
  });
  const req = await request(p);
  await invited(req, 2);
  await expect(
    actor(1, "select public.approve_directory_access($1,$2)", [org, req]),
  ).rejects.toThrow(/Access already defined/);
  expect((await effective(2)).areas).toEqual([
    { team_id: music, level: "responsible" },
  ]);
});
async function legacy(
  key: number,
  user: number,
  role: string,
  team: string | null,
) {
  const p = await create(1, key, null);
  await db.query(
    "insert into public.directory_access_requests(org_id,person_id,requested_role,team_id,status,user_id,created_by) values($1,$2,$3,$4,'pending',$5,$6)",
    [org, p, role, team, id(user), id(1)],
  );
  return (
    await db.query<{ id: string }>(
      "select id from public.directory_access_requests where person_id=$1",
      [p],
    )
  ).rows[0].id;
}
it("old pending requests: admin, member and leader map conservatively; editor and planner are blocked", async () => {
  await actor(1, "select public.approve_directory_access($1,$2)", [
    org,
    await legacy(460, 10, "admin", null),
  ]);
  expect((await effective(10)).special).toEqual([{ role: "admin" }]);
  await actor(1, "select public.approve_directory_access($1,$2)", [
    org,
    await legacy(461, 11, "member", null),
  ]);
  const member = await effective(11);
  expect(member.areas).toEqual([]);
  expect(member.special).toEqual([]);
  expect(member.status).toEqual([{ status: "approved" }]);
  expect(
    member.grants.map((g) => (g as { permission: string }).permission),
  ).toEqual(["read_agenda"]);
  await actor(1, "select public.approve_directory_access($1,$2)", [
    org,
    await legacy(462, 12, "leader", music),
  ]);
  expect((await effective(12)).areas).toEqual([
    { team_id: music, level: "responsible" },
  ]);
  for (const [key, user, role] of [
    [463, 13, "editor"],
    [464, 14, "planner"],
  ] as const) {
    const req = await legacy(key, user, role, null);
    await expect(
      actor(1, "select public.approve_directory_access($1,$2)", [org, req]),
    ).rejects.toThrow(/Legacy request/);
    const after = await effective(user);
    expect(after.status).toEqual([{ status: "pending" }]);
    expect(after.grants).toEqual([]);
    expect(
      (
        await db.query(
          "select status from public.directory_access_requests where id=$1",
          [req],
        )
      ).rows,
    ).toEqual([{ status: "pending" }]);
  }
});
it("a new row cannot carry a legacy role together with the new access fields", async () => {
  const p = await create(1, 470, null);
  await expect(
    db.query(
      "insert into public.directory_access_requests(org_id,person_id,requested_role,special_role,created_by) values($1,$2,'member','admin',$3)",
      [org, p, id(1)],
    ),
  ).rejects.toThrow();
  await expect(
    db.query(
      "insert into public.directory_access_requests(org_id,person_id,special_role,created_by) values($1,$2,'production',$3)",
      [org, p, id(1)],
    ),
  ).rejects.toThrow();
  await expect(
    db.query(
      'insert into public.directory_access_requests(org_id,person_id,special_role,area_levels,created_by) values($1,$2,null,\'[{"team":"x","level":"boss"}]\',$3)',
      [org, p, id(1)],
    ),
  ).rejects.toThrow();
});
it("approve_member still approves an existing account directly (not reachable from requests)", async () => {
  await actor(1, "select public.approve_member($1,$2,'member',null)", [
    org,
    id(17),
  ]);
  expect((await effective(17)).status).toEqual([{ status: "approved" }]);
});
