import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  other = id(101),
  team = id(200),
  role = id(300);
async function actor(n: number | null, query: string, params: unknown[] = []) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(query, params);
  } finally {
    await db.exec("reset role");
  }
}
const payload = {
  firstName: "Ana",
  lastName: "Demo",
  active: true,
  email: "ana@example.invalid",
  phone: "+54 11 5555 0100",
  teams: [{ teamId: team, roleIds: [role, id(301)] }],
  access: {
    email: "access@example.invalid",
    special: null,
    levels: [{ teamId: team, level: "collaborator" }],
  },
};
async function create(n: number, key: number, data: unknown = payload) {
  const result = await actor(
    n,
    `select public.create_directory_person($1,$2,$3) id`,
    [org, id(key), JSON.stringify(data)],
  );
  return (result.rows[0] as { id: string }).id;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(
    `insert into public.organizations(id,name,slug) values('${org}','Demo','create-demo'),('${other}','Otra','create-other');insert into auth.users(id) values ${[1, 2, 3, 4, 5].map((n) => `('${id(n)}')`).join(",")};update public.profiles set approved_at=now() where user_id<>'${id(5)}';insert into public.memberships(org_id,user_id,status) values ${[1, 2, 3, 4, 5].map((n) => `('${org}','${id(n)}','${n === 5 ? "pending" : "approved"}')`).join(",")};insert into public.teams(id,org_id,name) values('${team}','${org}','Música'),('${id(201)}','${other}','Ajeno');insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Voz'),('${id(301)}','${org}','${team}','Instrumento'),('${id(302)}','${other}','${id(201)}','Ajeno');insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(2)}','assign',null),('${org}','${id(2)}','read_agenda',null),('${org}','${id(2)}','read_content',null),('${org}','${id(2)}','manage_contacts',null),('${org}','${id(2)}','read_people',null),('${org}','${id(3)}','assign','${team}'),('${org}','${id(4)}','read_people',null),('${org}','${id(5)}','administer',null);`,
  );
});
afterAll(async () => await db.close());
it("atomically saves contacts, several functions and requested profile without creating accounts or granting access", async () => {
  const person = await create(1, 400);
  expect(
    (
      await actor(
        1,
        `select * from public.person_contacts where person_id='${person}'`,
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (
      await actor(
        1,
        `select * from public.team_member_roles where person_id='${person}'`,
      )
    ).rows,
  ).toHaveLength(2);
  const req = (
    await actor(
      1,
      `select status,requested_role,user_id from public.directory_access_requests where person_id='${person}'`,
    )
  ).rows;
  expect(req).toEqual([
    { status: "draft", requested_role: null, user_id: null },
  ]);
  expect((await db.query("select * from auth.users")).rows).toHaveLength(5);
});
it("same request retries return one person; changed payload fails instead of overwriting", async () => {
  expect(await create(1, 401)).toBe(await create(1, 401));
  await expect(
    create(1, 401, { ...payload, firstName: "Otro" }),
  ).rejects.toThrow(/changed/);
});
it("rolls back every row and retry receipt when a late function/contact/access selection is invalid", async () => {
  const before = (await db.query("select * from public.people")).rows.length;
  for (const data of [
    { ...payload, teams: [{ teamId: team, roleIds: [role, id(302)] }] },
    { ...payload, email: "invalid" },
    {
      ...payload,
      access: {
        email: null,
        special: null,
        levels: [{ teamId: id(201), level: "responsible" }],
      },
    },
    { ...payload, teams: [{ teamId: id(201), roleIds: [] }] },
  ])
    await expect(create(1, 402, data)).rejects.toThrow();
  expect((await db.query("select * from public.people")).rows).toHaveLength(
    before,
  );
  expect(
    (
      await actor(
        1,
        `select * from public.directory_create_receipts where request_id='${id(402)}'`,
      )
    ).rows,
  ).toEqual([]);
  expect(await create(1, 402)).toBeTruthy();
});
it("planner may save directory/contact but cannot request app permissions; no team/reader/pending/anon escalation", async () => {
  await expect(create(2, 403)).rejects.toThrow(/Forbidden access/);
  expect(await create(2, 403, { ...payload, access: null })).toBeTruthy();
  for (const n of [3, 4, 5])
    await expect(create(n, 404)).rejects.toThrow(/Forbidden/);
  await expect(
    actor(null, `select public.create_directory_person($1,$2,$3)`, [
      org,
      id(404),
      JSON.stringify(payload),
    ]),
  ).rejects.toThrow(/permission denied/);
  for (const n of [2, 3, 4, 5])
    expect(
      (await actor(n, "select * from public.directory_access_requests")).rows,
    ).toEqual([]);
});
it("limits teams and functions and leaves a deleted receipt unavailable instead of resurrecting a person", async () => {
  await expect(
    create(1, 405, {
      ...payload,
      teams: Array.from({ length: 51 }, () => ({ teamId: team, roleIds: [] })),
    }),
  ).rejects.toThrow();
  const person = await create(1, 406, {
    ...payload,
    email: null,
    phone: null,
    access: null,
    teams: [],
  });
  await actor(1, `delete from public.people where id='${person}'`);
  await expect(
    create(1, 406, {
      ...payload,
      email: null,
      phone: null,
      access: null,
      teams: [],
    }),
  ).rejects.toThrow(/unavailable/);
});

async function accessFor(key: number) {
  const person = await create(1, key);
  const rows = await actor(
    1,
    "select id from public.directory_access_requests where person_id=$1",
    [person],
  );
  return { person, request: (rows.rows[0] as { id: string }).id };
}
async function claim(request: string) {
  const result = await actor(
    1,
    "select public.claim_directory_invitation($1,$2) result",
    [org, request],
  );
  return (
    result.rows[0] as {
      result: { ready: boolean; attemptId: string; status: string };
    }
  ).result;
}
it("claims invitations once, preserves requested role and only links/approves at explicit administrative approval", async () => {
  await db.query(
    "delete from public.permission_grants where subject_user_id=$1",
    [id(5)],
  );
  const { person, request } = await accessFor(410);
  const first = await claim(request);
  expect(first.ready).toBe(true);
  expect((await claim(request)).ready).toBe(false);
  expect(
    (
      await actor(
        1,
        "select public.finish_directory_invitation($1,$2,$3,$4,true) done",
        [org, request, id(999), id(5)],
      )
    ).rows,
  ).toEqual([{ done: false }]);
  await actor(
    1,
    "select public.finish_directory_invitation($1,$2,$3,$4,true)",
    [org, request, first.attemptId, id(5)],
  );
  expect(
    (
      await db.query(
        "select approved_at,person_id from public.profiles where user_id=$1",
        [id(5)],
      )
    ).rows,
  ).toEqual([{ approved_at: null, person_id: null }]);
  await expect(
    actor(2, "select public.approve_directory_access($1,$2)", [org, request]),
  ).rejects.toThrow(/Forbidden/);
  await actor(1, "select public.approve_directory_access($1,$2)", [
    org,
    request,
  ]);
  expect(
    (
      await db.query("select person_id from public.profiles where user_id=$1", [
        id(5),
      ])
    ).rows,
  ).toEqual([{ person_id: person }]);
  expect(
    (await actor(5, "select public.can_edit_meetings($1) allowed", [org])).rows,
  ).toEqual([{ allowed: false }]);
  expect(
    (
      await db.query(
        "select team_id,level from public.area_roles where user_id=$1",
        [id(5)],
      )
    ).rows,
  ).toEqual([{ team_id: team, level: "collaborator" }]);
  expect(
    (
      await actor(
        5,
        "select public.has_permission($1,'manage_contacts') allowed",
        [org],
      )
    ).rows,
  ).toEqual([{ allowed: false }]);
  await actor(1, "select public.approve_directory_access($1,$2)", [
    org,
    request,
  ]);
});
it("does not replace an existing identity link hidden by profiles UPDATE RLS", async () => {
  const a = await accessFor(411),
    b = await accessFor(412);
  await actor(1, "select public.link_member_person($1,$2,$3)", [
    org,
    id(4),
    a.person,
  ]);
  const attempt = await claim(b.request);
  await actor(
    1,
    "select public.finish_directory_invitation($1,$2,$3,$4,true)",
    [org, b.request, attempt.attemptId, id(4)],
  );
  await expect(
    actor(1, "select public.approve_directory_access($1,$2)", [org, b.request]),
  ).rejects.toThrow(/Identity already linked/);
  expect(
    (
      await db.query("select person_id from public.profiles where user_id=$1", [
        id(4),
      ])
    ).rows,
  ).toEqual([{ person_id: a.person }]);
});
it("records a late known result for the same attempt after stale claim without resending or autoapproval", async () => {
  const { request } = await accessFor(413);
  const attempt = await claim(request);
  await db.query(
    "update public.directory_access_requests set attempted_at=now()-interval '6 minutes' where id=$1",
    [request],
  );
  expect((await claim(request)).status).toBe("needs_review");
  expect(
    (
      await actor(
        1,
        "select public.finish_directory_invitation($1,$2,$3,$4,false) done",
        [org, request, attempt.attemptId, id(3)],
      )
    ).rows,
  ).toEqual([{ done: true }]);
  await actor(1, "select public.resume_directory_membership($1,$2)", [
    org,
    request,
  ]);
  expect(
    (
      await actor(
        1,
        "select status,user_id from public.directory_access_requests where id=$1",
        [request],
      )
    ).rows,
  ).toEqual([{ status: "pending", user_id: id(3) }]);
});
it("keeps uncertain invitations stopped and rejects lost-update function edits atomically", async () => {
  const { request, person } = await accessFor(414);
  const attempt = await claim(request);
  await actor(
    1,
    "select public.finish_directory_invitation($1,$2,$3,null,false)",
    [org, request, attempt.attemptId],
  );
  expect((await claim(request)).ready).toBe(false);
  await expect(
    actor(1, "select public.resume_directory_membership($1,$2)", [
      org,
      request,
    ]),
  ).rejects.toThrow(/Reconciliation/);
  await actor(1, "select public.set_person_team_functions($1,$2,$3,$4,$5)", [
    org,
    team,
    person,
    [role, id(301)],
    [role],
  ]);
  await expect(
    actor(1, "select public.set_person_team_functions($1,$2,$3,$4,$5)", [
      org,
      team,
      person,
      [role, id(301)],
      [],
    ]),
  ).rejects.toThrow(/Functions changed/);
  await expect(
    actor(1, "select public.set_person_team_functions($1,$2,$3,$4,$5)", [
      org,
      team,
      person,
      [role],
      [id(302)],
    ]),
  ).rejects.toThrow();
  expect(
    (
      await actor(
        1,
        "select role_id from public.team_member_roles where person_id=$1",
        [person],
      )
    ).rows,
  ).toEqual([{ role_id: role }]);
});

it("song search filters before paging, treats wildcards literally and isolates organization/RLS", async () => {
  await db.exec(`insert into public.songs(org_id,title,artist) select '${org}','Tema '||lpad(i::text,4,'0'),'Demo' from generate_series(1,510) i;
  insert into public.songs(org_id,title,artist) values('${org}','Última canción 100%','Prueba'),('${other}','Última ajena','Prueba');`);
  expect(
    (
      await actor(
        1,
        "select * from public.search_song_library($1,'ultima',1)",
        [org],
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (
      await actor(1, "select * from public.search_song_library($1,'%',1)", [
        org,
      ])
    ).rows,
  ).toHaveLength(1);
  expect(
    (
      await actor(1, "select * from public.search_song_library($1,'Tema',11)", [
        org,
      ])
    ).rows,
  ).toHaveLength(10);
  expect(
    (await actor(4, "select * from public.search_song_library($1,'',1)", [org]))
      .rows,
  ).toHaveLength(0);
  expect(
    (
      await actor(1, "select * from public.search_song_library($1,'',1)", [
        other,
      ])
    ).rows,
  ).toHaveLength(0);
  await expect(
    actor(null, "select * from public.search_song_library($1,'',1)", [org]),
  ).rejects.toThrow();
});
