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
async function add(
  user: string | null,
  m: string,
  key: string,
  p: string | null,
  g: string | null,
  fn = "Bienvenida",
) {
  return (await rpc(user, "add_block_participant", [
    m,
    key,
    p,
    g,
    fn,
  ])) as string;
}
async function group(user: string | null, name: string, ref: string | null) {
  return (await rpc(user, "create_meeting_group", [org, name, ref])) as string;
}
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
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${self}','read_agenda',null),('${org}','${stranger}','read_agenda',null) on conflict do nothing`,
  );
});
afterAll(async () => db.close());

const liveBlocks = async (user: string | null, m: string) =>
  (
    (await rpc(user, "get_live_snapshot", [m])) as {
      blocks: {
        id: string;
        participants: { name: string | null; role: string; kind: string }[];
      }[];
    }
  ).blocks;

it("lists participants and groups per block, hiding who is unavailable", async () => {
  const m = await meeting();
  const coro = await group(production, "Coro vivo", pReferent);
  const mine = await add(
    production,
    m.meetingId,
    blockKey(1),
    pSelf,
    null,
    "Oración",
  );
  await add(production, m.meetingId, blockKey(1), null, coro, "");
  const away = await add(
    production,
    m.meetingId,
    blockKey(2),
    pNoAccount,
    null,
    "Lectura",
  );
  await rpc(production, "confirm_participant", [away, "unavailable", null, 1]);
  const blocks = await liveBlocks(production, m.meetingId);
  expect(blocks[0].participants).toEqual(
    expect.arrayContaining([
      { name: "Ana Propia", role: "Oración", kind: "person" },
      { name: null, role: "Coro vivo", kind: "group" },
    ]),
  );
  expect(blocks[0].participants).toHaveLength(2);
  expect(blocks[1].participants).toEqual([]);
  expect(mine).toBeTruthy();
});
it("shows person names only to Producción, read_people or the person themself", async () => {
  const m = await meeting();
  await add(production, m.meetingId, blockKey(1), pSelf, null, "Oración");
  const names = async (u: string) =>
    (await liveBlocks(u, m.meetingId))[0].participants.map((p) => p.name);
  expect(await names(production)).toEqual(["Ana Propia"]);
  expect(await names(self)).toEqual(["Ana Propia"]);
  expect(await names(reader)).toEqual([null]);
  expect(JSON.stringify(await liveBlocks(reader, m.meetingId))).not.toMatch(
    /Ana|Propia/,
  );
  const other = await names(stranger);
  expect(other).toEqual([null]);
});
it("stays closed to anon and keeps the SECURITY DEFINER contract", async () => {
  const m = await meeting();
  await add(production, m.meetingId, blockKey(1), pSelf, null, "Oración");
  await expect(rpc(null, "get_live_snapshot", [m.meetingId])).rejects.toThrow();
  await expect(
    rpc(outsider, "get_live_snapshot", [m.meetingId]),
  ).rejects.toThrow();
  const fn = await db.query<{ prosecdef: boolean; config: string[] }>(
    "select prosecdef, proconfig config from pg_proc where oid = 'public.get_live_snapshot(uuid)'::regprocedure",
  );
  expect(fn.rows[0].prosecdef).toBe(true);
  expect(fn.rows[0].config).toContain('search_path=""');
  const anon = await db.query<{ ok: boolean }>(
    "select has_function_privilege('anon','public.get_live_snapshot(uuid)','execute') ok",
  );
  expect(anon.rows[0].ok).toBe(false);
});
