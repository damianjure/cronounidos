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
        { ...emptyBlock("Bienvenida"), clientKey: blockKey(1), durationSeconds: 300 },
        { ...emptyBlock("Alabanza"), clientKey: blockKey(2), durationSeconds: 600 },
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
  return (await rpc(user, "add_block_participant", [m, key, p, g, fn])) as string;
}
async function group(user: string | null, name: string, ref: string | null) {
  return (await rpc(user, "create_meeting_group", [org, name, ref])) as string;
}
type Row = {
  id: string;
  personName: string | null;
  label: string;
  status: string;
  confirmedBy: string | null;
  note: string | null;
  kind: string;
};
async function list(user: string, m: string) {
  return (await rpc(user, "list_meeting_participants", [m])) as Row[];
}
async function coverage(user: string | null, o = org) {
  return (await rpc(user, "participant_coverage", [
    o,
    "2029-09-20",
    "2029-10-20",
  ])) as { meetingId: string; participantId: string; status: string }[];
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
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
  await rpc(admin, "save_member_access", [org, production, null, "production", "[]"]);
  await rpc(admin, "save_member_access", [org, referent, pReferent, null, "[]"]);
  await rpc(admin, "save_member_access", [org, self, pSelf, null, "[]"]);
  await rpc(admin, "save_member_access", [org, stranger, null, null, "[]"]);
});
afterAll(async () => db.close());

it("only Producción and Admin add participants and groups", async () => {
  const m = await meeting();
  for (const who of [reader, self, referent, stranger, null])
    await expect(add(who, m.meetingId, blockKey(1), pSelf, null)).rejects.toThrow();
  await expect(group(self, "Coro", null)).rejects.toThrow(/Forbidden/);
  await expect(group(null, "Coro", null)).rejects.toThrow();
  await add(production, m.meetingId, blockKey(1), pSelf, null);
  await group(admin, "Quinteto", null);
});
it("a person with an account confirms themself or Producción does, recording who", async () => {
  const m = await meeting();
  const own = await add(production, m.meetingId, blockKey(1), pSelf, null, "Oración");
  const none = await add(production, m.meetingId, blockKey(2), pNoAccount, null, "Cierre");
  await expect(rpc(stranger, "confirm_participant", [own, "confirmed", null])).rejects.toThrow(/Forbidden/);
  await expect(rpc(self, "confirm_participant", [none, "confirmed", null])).rejects.toThrow(/Forbidden/);
  await expect(rpc(null, "confirm_participant", [own, "confirmed", null])).rejects.toThrow();
  await rpc(self, "confirm_participant", [own, "confirmed", null]);
  await rpc(production, "confirm_participant", [none, "confirmed", null]);
  const rows = await list(production, m.meetingId);
  expect(rows.find((r) => r.id === own)).toMatchObject({ status: "confirmed", confirmedBy: "La propia persona" });
  expect(rows.find((r) => r.id === none)).toMatchObject({ status: "confirmed", confirmedBy: "Producción" });
});
it("a group occupies one position and its referent or Producción confirms with a note", async () => {
  const m = await meeting();
  const coro = await group(production, "Coro", pReferent);
  const lone = await group(production, "Quinteto del culto", null);
  const g1 = await add(production, m.meetingId, blockKey(2), null, coro, "");
  const g2 = await add(production, m.meetingId, blockKey(2), null, lone, "");
  await expect(add(production, m.meetingId, blockKey(2), null, coro, "")).rejects.toThrow();
  await expect(rpc(self, "confirm_participant", [g1, "confirmed", null])).rejects.toThrow(/Forbidden/);
  await expect(rpc(referent, "confirm_participant", [g2, "confirmed", null])).rejects.toThrow(/Forbidden/);
  await rpc(referent, "confirm_participant", [g1, "confirmed", "Vienen 6"]);
  await rpc(production, "confirm_participant", [g2, "unavailable", "Sin quinteto"]);
  const rows = await list(production, m.meetingId);
  expect(rows.find((r) => r.id === g1)).toMatchObject({ status: "confirmed", note: "Vienen 6", kind: "group", label: "Coro" });
  expect(rows.filter((r) => r.kind === "group")).toHaveLength(2);
});
it("counts in coverage as one row per participant or group, with no names", async () => {
  const m = await meeting();
  const coro = await group(production, "Coro 2", pReferent);
  await add(production, m.meetingId, blockKey(1), pSelf, null, "Oración");
  await add(production, m.meetingId, blockKey(2), null, coro, "");
  const rows = (await coverage(production)).filter((r) => r.meetingId === m.meetingId);
  expect(rows).toHaveLength(2);
  expect(JSON.stringify(rows)).not.toMatch(/Ana|Propia|Rita/);
  await expect(coverage(reader)).rejects.toThrow(/Forbidden/);
  await expect(coverage(null)).rejects.toThrow();
});
it("enforces the confirmation and creation rules", async () => {
  const m = await meeting();
  const own = await add(production, m.meetingId, blockKey(1), pSelf, null, "Oración");
  await rpc(self, "confirm_participant", [own, "confirmed", null]);
  // Only Producción can send a participant back to pending.
  await expect(rpc(self, "confirm_participant", [own, "pending", null])).rejects.toThrow(/Forbidden/);
  await rpc(production, "confirm_participant", [own, "pending", null]);
  const row = (await list(production, m.meetingId)).find((r) => r.id === own)!;
  expect(row).toMatchObject({ status: "pending", confirmedBy: null });
  await expect(rpc(self, "confirm_participant", [own, "confirmed", "x".repeat(201)])).rejects.toThrow(/Note too long/);
  await expect(add(production, m.meetingId, blockKey(99), pReferent, null)).rejects.toThrow(/Invalid block/);
  await expect(add(production, m.meetingId, blockKey(1), pReferent, "c0000000-0000-4000-8000-0000000000ff")).rejects.toThrow();
  await db.exec(`update public.meetings set status='finished' where id='${m.meetingId}'`);
  await expect(add(production, m.meetingId, blockKey(2), pReferent, null)).rejects.toThrow(/Meeting closed/);
});
it("lists the groups only for Producción, with the referent name", async () => {
  await group(production, "Coro de lista", pReferent);
  const rows = (await rpc(production, "list_meeting_groups", [org])) as { name: string; referentName: string | null }[];
  expect(rows.find((g) => g.name === "Coro de lista")?.referentName).toBe("Rita Referente");
  for (const who of [reader, self, referent, null])
    await expect(rpc(who, "list_meeting_groups", [org])).rejects.toThrow();
});
it("names are readable only by Producción, read_people or the person themself", async () => {
  const m = await meeting();
  await add(production, m.meetingId, blockKey(1), pSelf, null, "Oración");
  expect((await list(production, m.meetingId))[0].personName).toBe("Ana Propia");
  expect((await list(self, m.meetingId))[0].personName).toBe("Ana Propia");
  expect(await list(stranger, m.meetingId)).toEqual([]);
  await expect(list(outsider, m.meetingId)).rejects.toThrow();
});
it("is isolated per organization and closed to direct table access", async () => {
  const m = await meeting();
  await expect(add(outsider, m.meetingId, blockKey(1), pSelf, null)).rejects.toThrow();
  await expect(add(production, m.meetingId, blockKey(1), pForeign, null)).rejects.toThrow();
  await expect(group(production, "Mal referente", pForeign)).rejects.toThrow();
  for (const who of [production, null]) await expect(coverage(who, other)).rejects.toThrow();
  for (const table of ["block_participants", "meeting_groups"])
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await expect(db.query(`select * from public.${table}`)).rejects.toThrow();
      await db.exec("reset role");
    }
});
