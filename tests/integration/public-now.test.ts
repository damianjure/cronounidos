import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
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
  // Slice 7 (S8): only the Responsable de Programa or Admin start and close
  // the live, so the operator of this suite is a Responsable de Programa.
  await db.exec(`select private.ensure_base_teams('${org}');
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}','${operator}',id,'responsible' from public.teams where org_id='${org}' and area_key='program'`);
});
afterAll(async () => db.close());

async function snapshot(user: string, meetingId: string) {
  return liveSnapshot.parse(await rpc(user, "get_live_snapshot", [meetingId]));
}
async function transition(s: LiveSnapshot, command: string, user = operator) {
  return liveSnapshot.parse(
    await rpc(user, "transition_live", [
      s.meetingId,
      s.version,
      crypto.randomUUID(),
      command,
    ]),
  );
}
// public A, internal B (secret), public C, internal D.
async function live(publish = true) {
  const meta = {
    title: "Reunión pública y interna",
    date: "2029-10-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const s = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, meta, null]),
  );
  if (!publish) return s;
  return snapshotSchema.parse(
    await rpc(admin, "publish_editor_snapshot", [
      s.meetingId,
      s.version,
      meta,
      [
        {
          ...emptyBlock("Alabanza pública"),
          durationSeconds: 600,
          guests: [{ name: "Invitada Secreta", role: "Orador" }],
          notes: "Nota privada nunca pública",
        },
        {
          ...emptyBlock("Ensayo interno de ujieres"),
          visibility: "internal",
          durationSeconds: 300,
          liveNote: "Indicación interna",
        },
        { ...emptyBlock("Mensaje público"), durationSeconds: 900 },
        {
          ...emptyBlock("Cuentas internas"),
          visibility: "internal",
          durationSeconds: 300,
        },
      ],
    ]),
  );
}
type NowRow = {
  meeting_id: string;
  activity: string;
  sort_order: number;
  is_free: boolean;
};
async function nowRows(meetingId: string | null) {
  await db.exec("set role anon");
  try {
    return (
      await db.query<NowRow>("select * from public.public_now($1)", [meetingId])
    ).rows;
  } finally {
    await db.exec("reset role");
  }
}

it("shows only the current public block and none before the start", async () => {
  const m = await live();
  expect(await nowRows(m.meetingId)).toEqual([]);
  const s = await transition(await snapshot(operator, m.meetingId), "start");
  expect((await nowRows(m.meetingId)).map((r) => r.activity)).toEqual([
    "Alabanza pública",
  ]);
  expect(s.status).toBe("running");
});
it("keeps the last public block while an internal one runs", async () => {
  const m = await live();
  let s = await transition(await snapshot(operator, m.meetingId), "start");
  s = await transition(s, "next");
  expect(s.blocks.find((b) => b.id === s.activeBlockId)?.name).toBe(
    "Ensayo interno de ujieres",
  );
  expect((await nowRows(m.meetingId)).map((r) => r.activity)).toEqual([
    "Alabanza pública",
  ]);
  s = await transition(s, "next");
  expect((await nowRows(m.meetingId)).map((r) => r.activity)).toEqual([
    "Mensaje público",
  ]);
  s = await transition(s, "next");
  expect((await nowRows(m.meetingId)).map((r) => r.activity)).toEqual([
    "Mensaje público",
  ]);
});
it("shows nothing once the meeting is closed and nothing for drafts", async () => {
  const m = await live();
  const started = await transition(
    await snapshot(operator, m.meetingId),
    "start",
  );
  await transition(started, "close");
  expect(await nowRows(m.meetingId)).toEqual([]);
  const draft = await live(false);
  expect(await nowRows(draft.meetingId)).toEqual([]);
});
it("leaks no names, songs, internal blocks or notes to anon", async () => {
  const m = await live();
  let s = await transition(await snapshot(operator, m.meetingId), "start");
  for (let i = 0; i < 4; i++) {
    const rows = await nowRows(m.meetingId);
    const text = JSON.stringify(rows);
    for (const secret of [
      "Invitada Secreta",
      "Nota privada",
      "Indicación interna",
      "ujieres",
      "Cuentas internas",
      "Ana",
      "Propia",
      "Rita",
    ])
      expect(text).not.toContain(secret);
    expect(
      Object.keys(
        rows[0] ?? { meeting_id: 1, activity: 1, sort_order: 1, is_free: 1 },
      ).sort(),
    ).toEqual(["activity", "is_free", "meeting_id", "sort_order"]);
    if (i < 3) s = await transition(s, "next");
  }
  for (const table of [
    "meeting_live_state",
    "block_participants",
    "block_parts",
    "meeting_blocks",
  ]) {
    await db.exec("set role anon");
    await expect(db.query(`select * from public.${table}`)).rejects.toThrow();
    await db.exec("reset role");
  }
  await expect(rpc(null, "get_live_snapshot", [m.meetingId])).rejects.toThrow();
});
it("lists every running public meeting when no meeting is given", async () => {
  const m = await live();
  await transition(await snapshot(operator, m.meetingId), "start");
  const all = await nowRows(null);
  expect(
    all.some(
      (r) => r.meeting_id === m.meetingId && r.activity === "Alabanza pública",
    ),
  ).toBe(true);
});
