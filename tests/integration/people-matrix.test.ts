import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
let db: PGlite;
const id = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001",
  admin = id(1),
  reader = id(2),
  operator = id(3),
  scoped = id(4),
  pending = id(5),
  outsider = id(6),
  other = id(99);
async function rpc(user: string | null, name: string, args: unknown[]) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    const r = await db.query<{ result: unknown }>(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) result`,
      args,
    );
    return r.rows[0].result;
  } finally {
    await db.exec("reset role");
  }
}

const blockKey = (n: number) =>
  `b0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function meeting() {
  const meta = {
    title: "Reunión con participantes",
    date: "2029-10-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const s = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, meta, null]),
  );
  return snapshotSchema.parse(
    await rpc(admin, "publish_editor_snapshot", [
      s.meetingId,
      s.version,
      meta,
      [
        {
          ...emptyBlock("Bienvenida"),
          clientKey: blockKey(1),
          durationSeconds: 300,
        },
        {
          ...emptyBlock("Alabanza"),
          clientKey: blockKey(2),
          durationSeconds: 600,
        },
      ],
    ]),
  );
}
const person = (n: number) =>
  `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [production, referent, self, stranger] = [id(11), id(12), id(13), id(14)];
const [pSelf, pReferent, pNoAccount, pForeign] = [
  person(1),
  person(2),
  person(3),
  person(4),
];
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  // Historical window: Producción cannot exist after the cleanup migration.
  for (const file of readdirSync("supabase/migrations").sort())
    if (file < PRODUCTION_CLEANUP)
      await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(
    `insert into public.organizations(id,name,slug) values('${other}','Otra org ficticia','live-other');insert into auth.users(id,email) values ${[admin, reader, operator, scoped, pending, outsider].map((user, i) => `('${user}','live-${i}@example.invalid')`).join(",")};update public.profiles set approved_at=now() where user_id<>'${pending}';insert into public.memberships(org_id,user_id,status) values ${[admin, reader, operator, scoped, pending].map((user) => `('${org}','${user}','${user === pending ? "pending" : "approved"}')`).join(",")},('${other}','${outsider}','approved');insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null),('${org}','${operator}','operate_live',null),('${org}','${scoped}','operate_live','10000000-0000-4000-8000-000000000201'),('${other}','${outsider}','administer',null);`,
  );

  await db.exec(`insert into auth.users(id,email) values ${[production, referent, self, stranger].map((u, i) => `('${u}','p-${i}@example.invalid')`).join(",")};
update public.profiles set approved_at=now() where user_id in (${[production, referent, self, stranger].map((u) => `'${u}'`).join(",")});
insert into public.memberships(org_id,user_id,status) values ${[production, referent, self, stranger].map((u) => `('${org}','${u}','approved')`).join(",")};
insert into public.people(id,org_id,first_name,last_name) values ('${pSelf}','${org}','Ana','Propia'),('${pReferent}','${org}','Rita','Referente'),('${pNoAccount}','${org}','Nora','SinCuenta');
insert into public.people(id,org_id,first_name,last_name) values ('${pForeign}','${other}','Otra','Persona');`);
  await rpc(admin, "save_member_access", [
    org,
    production,
    null,
    "production",
    "[]",
  ]);
  await rpc(admin, "save_member_access", [
    org,
    referent,
    pReferent,
    null,
    "[]",
  ]);
  await rpc(admin, "save_member_access", [org, self, pSelf, null, "[]"]);
  await rpc(admin, "save_member_access", [org, stranger, null, null, "[]"]);
  const team = "10000000-0000-4000-8000-000000000201";
  await db.exec(`insert into public.people(id,org_id,first_name,last_name) values ('${person(5)}','${org}','Alba','Ausente'),('${person(6)}','${org}','Elio','SinEquipo');
insert into public.roles(id,org_id,team_id,name) values ('${person(50)}','${org}','${team}','Guitarra'),('${person(51)}','${org}','${team}','Teclado'),('${person(52)}','${org}','${team}','Bajo');
insert into public.team_memberships(org_id,team_id,person_id) select '${org}','${team}',id from public.people where id in ('${pSelf}','${pReferent}','${pNoAccount}','${person(5)}') on conflict do nothing;
insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values ('${org}','${person(5)}','2029-09-30','2029-10-02');`);
});
afterAll(async () => db.close());

const team = "10000000-0000-4000-8000-000000000201";
// Meeting with three positions: one confirmed (Ana), one pending (Rita), one empty.
async function staffed() {
  const m = await meeting();
  const pos = [0, 1, 2].map(() => crypto.randomUUID());
  await db.exec(`insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values
  ('${pos[0]}','${org}','${m.meetingId}','${team}','${person(50)}','critical'),
  ('${pos[1]}','${org}','${m.meetingId}','${team}','${person(51)}','required'),
  ('${pos[2]}','${org}','${m.meetingId}','${team}','${person(52)}','required');
  insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values
  ('${org}','${m.meetingId}','${pos[0]}','${pSelf}','confirmed'),('${org}','${m.meetingId}','${pos[1]}','${pReferent}','pending');`);
  return { m, pos };
}
type PersonRow = { personId: string; name: string; state: string };
const matrix = async (u: string | null, meeting: string) =>
  (await rpc(u, "people_matrix", [meeting])) as PersonRow[];
const stateOf = (rows: PersonRow[], p: string) =>
  rows.find((r) => r.personId === p)?.state;

it("classifies every person: Confirmó, Asignado sin responder, No disponible, Libre, No asignado", async () => {
  const { m } = await staffed();
  const rows = await matrix(production, m.meetingId);
  expect(stateOf(rows, pSelf)).toBe("confirmed");
  expect(stateOf(rows, pReferent)).toBe("pending");
  expect(stateOf(rows, person(5))).toBe("unavailable");
  expect(stateOf(rows, pNoAccount)).toBe("free");
  expect(stateOf(rows, person(6))).toBe("unassigned");
});
it("is visible only to Producción and Admin", async () => {
  const { m } = await staffed();
  expect((await matrix(admin, m.meetingId)).length).toBeGreaterThan(0);
  for (const who of [reader, self, referent, stranger, outsider, null])
    await expect(matrix(who, m.meetingId)).rejects.toThrow();
});
it("tapping an empty position lists available people and excludes No disponible", async () => {
  const { pos } = await staffed();
  const rows = (await rpc(production, "available_people_for_position", [
    pos[2],
  ])) as (PersonRow & { busy: boolean })[];
  const ids = rows.map((r) => r.personId);
  expect(ids).toContain(pNoAccount);
  expect(ids).not.toContain(person(5));
  expect(ids).not.toContain(person(6));
  // A08: someone already placed elsewhere in the meeting stays listed, flagged busy.
  expect(rows.find((r) => r.personId === pSelf)?.busy).toBe(true);
  expect(rows.find((r) => r.personId === pNoAccount)?.busy).toBe(false);
});
it("refuses a taken position and any other caller", async () => {
  const { pos } = await staffed();
  await expect(
    rpc(production, "available_people_for_position", [pos[0]]),
  ).rejects.toThrow(/taken/i);
  for (const who of [reader, self, outsider, null])
    await expect(
      rpc(who, "available_people_for_position", [pos[2]]),
    ).rejects.toThrow();
});

it("marks participants busy and excludes people who declined a participation", async () => {
  const { m, pos } = await staffed();
  const participant = await rpc(production, "add_block_participant", [
    m.meetingId,
    blockKey(1),
    pNoAccount,
    null,
    "Oración",
  ]);
  const candidates = () =>
    rpc(production, "available_people_for_position", [pos[2]]) as Promise<
      { personId: string; busy: boolean }[]
    >;
  expect(
    (await candidates()).find((r) => r.personId === pNoAccount)?.busy,
  ).toBe(true);
  await rpc(production, "confirm_participant", [
    participant,
    "unavailable",
    "No puedo",
    1,
  ]);
  expect((await candidates()).map((r) => r.personId)).not.toContain(pNoAccount);
});
it("the coverage matrix and participant coverage are for Producción and Admin only", async () => {
  await staffed();
  const range = [org, "2029-09-20", "2029-10-20"];
  expect(
    ((await rpc(production, "coverage_matrix", range)) as unknown[]).length,
  ).toBeGreaterThan(0);
  await expect(rpc(reader, "coverage_matrix", range)).rejects.toThrow(
    /Forbidden/,
  );
  await expect(rpc(reader, "participant_coverage", range)).rejects.toThrow(
    /Forbidden/,
  );
  await expect(
    rpc(production, "participant_coverage", range),
  ).resolves.toBeDefined();
});
it("the calendar shows every meeting to Producción and Admin and only their own to the rest", async () => {
  const { m } = await staffed();
  const other = await meeting();
  const range = [org, "2029-09-20", "2029-10-20"];
  const ids = async (u: string) =>
    (
      (await rpc(u, "calendar_overview", range)) as {
        meetings: { id: string }[];
      }
    ).meetings.map((x) => x.id);
  for (const who of [production, admin]) {
    const all = await ids(who);
    expect(all).toContain(m.meetingId);
    expect(all).toContain(other.meetingId);
  }
  const mine = await ids(self);
  expect(mine).toContain(m.meetingId);
  expect(mine).not.toContain(other.meetingId);
  expect(await ids(stranger)).toEqual([]);
  // A reader with only read_agenda no longer sees every published meeting.
  expect(await ids(reader)).toEqual([]);
  // participants count as "theirs" too
  await rpc(production, "add_block_participant", [
    other.meetingId,
    blockKey(1),
    pSelf,
    null,
    "Oración",
  ]);
  expect(await ids(self)).toContain(other.meetingId);
});
