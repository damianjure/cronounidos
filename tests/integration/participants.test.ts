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

it("only Producción and Admin add participants and groups", async () => {
  const m = await meeting();
  for (const who of [reader, self, referent, stranger, null])
    await expect(
      add(who, m.meetingId, blockKey(1), pSelf, null),
    ).rejects.toThrow();
  await expect(group(self, "Coro", null)).rejects.toThrow(/Forbidden/);
  await expect(group(null, "Coro", null)).rejects.toThrow();
  await add(production, m.meetingId, blockKey(1), pSelf, null);
  await group(admin, "Quinteto", null);
});
it("a person with an account confirms themself or Producción does, recording who", async () => {
  const m = await meeting();
  const own = await add(
    production,
    m.meetingId,
    blockKey(1),
    pSelf,
    null,
    "Oración",
  );
  const none = await add(
    production,
    m.meetingId,
    blockKey(2),
    pNoAccount,
    null,
    "Cierre",
  );
  await expect(
    rpc(stranger, "confirm_participant", [own, "confirmed", null, 1]),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    rpc(self, "confirm_participant", [none, "confirmed", null, 1]),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    rpc(null, "confirm_participant", [own, "confirmed", null, 1]),
  ).rejects.toThrow();
  await rpc(self, "confirm_participant", [own, "confirmed", null, 1]);
  await rpc(production, "confirm_participant", [none, "confirmed", null, 1]);
  const rows = await list(production, m.meetingId);
  expect(rows.find((r) => r.id === own)).toMatchObject({
    status: "confirmed",
    confirmedBy: "La propia persona",
  });
  expect(rows.find((r) => r.id === none)).toMatchObject({
    status: "confirmed",
    confirmedBy: "Producción",
  });
});
it("a group occupies one position and its referent or Producción confirms with a note", async () => {
  const m = await meeting();
  const coro = await group(production, "Coro", pReferent);
  const lone = await group(production, "Quinteto del culto", null);
  const g1 = await add(production, m.meetingId, blockKey(2), null, coro, "");
  const g2 = await add(production, m.meetingId, blockKey(2), null, lone, "");
  await expect(
    add(production, m.meetingId, blockKey(2), null, coro, ""),
  ).rejects.toThrow();
  await expect(
    rpc(self, "confirm_participant", [g1, "confirmed", null, 1]),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    rpc(referent, "confirm_participant", [g2, "confirmed", null, 1]),
  ).rejects.toThrow(/Forbidden/);
  await rpc(referent, "confirm_participant", [g1, "confirmed", "Vienen 6", 1]);
  await rpc(production, "confirm_participant", [
    g2,
    "unavailable",
    "Sin quinteto",
    1,
  ]);
  const rows = await list(production, m.meetingId);
  expect(rows.find((r) => r.id === g1)).toMatchObject({
    status: "confirmed",
    note: "Vienen 6",
    kind: "group",
    label: "Coro",
  });
  expect(rows.filter((r) => r.kind === "group")).toHaveLength(2);
});
it("counts in coverage as one row per participant or group, with no names", async () => {
  const m = await meeting();
  const coro = await group(production, "Coro 2", pReferent);
  await add(production, m.meetingId, blockKey(1), pSelf, null, "Oración");
  await add(production, m.meetingId, blockKey(2), null, coro, "");
  const rows = (await coverage(production)).filter(
    (r) => r.meetingId === m.meetingId,
  );
  expect(rows).toHaveLength(2);
  expect(JSON.stringify(rows)).not.toMatch(/Ana|Propia|Rita/);
  await expect(coverage(reader)).rejects.toMatchObject({ code: "42501" });
  await expect(coverage(null)).rejects.toThrow();
});
it("enforces the confirmation and creation rules", async () => {
  const m = await meeting();
  const own = await add(
    production,
    m.meetingId,
    blockKey(1),
    pSelf,
    null,
    "Oración",
  );
  await rpc(self, "confirm_participant", [own, "confirmed", null, 1]);
  // Only Producción can send a participant back to pending.
  await expect(
    rpc(self, "confirm_participant", [own, "pending", null, 2]),
  ).rejects.toThrow(/Forbidden/);
  await rpc(production, "confirm_participant", [own, "pending", null, 2]);
  const row = (await list(production, m.meetingId)).find((r) => r.id === own)!;
  expect(row).toMatchObject({ status: "pending", confirmedBy: null });
  await expect(
    rpc(self, "confirm_participant", [own, "confirmed", "x".repeat(201), 3]),
  ).rejects.toThrow(/Note too long/);
  await expect(
    add(production, m.meetingId, blockKey(99), pReferent, null),
  ).rejects.toThrow(/Invalid block/);
  await expect(
    add(
      production,
      m.meetingId,
      blockKey(1),
      pReferent,
      "c0000000-0000-4000-8000-0000000000ff",
    ),
  ).rejects.toThrow();
  await db.exec(
    `update public.meetings set status='finished' where id='${m.meetingId}'`,
  );
  await expect(
    add(production, m.meetingId, blockKey(2), pReferent, null),
  ).rejects.toThrow(/Meeting closed/);
});
it("lists the groups only for Producción, with the referent name", async () => {
  await group(production, "Coro de lista", pReferent);
  const rows = (await rpc(production, "list_meeting_groups", [org])) as {
    name: string;
    referentName: string | null;
  }[];
  expect(rows.find((g) => g.name === "Coro de lista")?.referentName).toBe(
    "Rita Referente",
  );
  for (const who of [reader, self, referent, null])
    await expect(rpc(who, "list_meeting_groups", [org])).rejects.toThrow();
});
it("names are readable only by Producción, read_people or the person themself", async () => {
  const m = await meeting();
  await add(production, m.meetingId, blockKey(1), pSelf, null, "Oración");
  expect((await list(production, m.meetingId))[0].personName).toBe(
    "Ana Propia",
  );
  expect((await list(self, m.meetingId))[0].personName).toBe("Ana Propia");
  expect(await list(stranger, m.meetingId)).toEqual([]);
  await expect(list(outsider, m.meetingId)).rejects.toThrow();
});
it("is isolated per organization and closed to direct table access", async () => {
  const m = await meeting();
  await expect(
    add(outsider, m.meetingId, blockKey(1), pSelf, null),
  ).rejects.toThrow();
  await expect(
    add(production, m.meetingId, blockKey(1), pForeign, null),
  ).rejects.toThrow();
  await expect(group(production, "Mal referente", pForeign)).rejects.toThrow();
  for (const who of [production, null])
    await expect(coverage(who, other)).rejects.toThrow();
  for (const table of ["block_participants", "meeting_groups"])
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await expect(db.query(`select * from public.${table}`)).rejects.toThrow();
      await db.exec("reset role");
    }
});

it("keeps the decline and removal in a private append-only history", async () => {
  const m = await meeting();
  const pid = await add(production, m.meetingId, blockKey(1), pSelf, null);
  await rpc(self, "confirm_participant", [
    pid,
    "unavailable",
    "No puedo llegar",
    1,
  ]);
  await rpc(production, "confirm_participant", [pid, "confirmed", null, 2]);
  await rpc(production, "remove_block_participant", [pid, 3]);
  const events = (
    await db.query<{
      event: string;
      previous: { note: string } | null;
      next: { note: string; status: string } | null;
    }>(
      "select event, previous, next from private.participant_events where participant_id=$1 order by sequence",
      [pid],
    )
  ).rows;
  expect(events.map((e) => e.event)).toEqual([
    "created",
    "responded",
    "responded",
    "removed",
  ]);
  expect(events[1].next).toMatchObject({
    status: "unavailable",
    note: "No puedo llegar",
  });
  expect(events[2].previous?.note).toBe("No puedo llegar");
  expect(events[3].previous).toMatchObject({ status: "confirmed" });
  expect(events[3].next).toBeNull();
  await db.exec("set role authenticated");
  try {
    await expect(
      db.query("select * from private.participant_events"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      db.query("delete from private.participant_events"),
    ).rejects.toMatchObject({ code: "42501" });
  } finally {
    await db.exec("reset role");
  }
});

it.each(["finished", "cancelled"])(
  "refuses confirmation and removal after %s",
  async (status) => {
    const m = await meeting();
    const pid = await add(production, m.meetingId, blockKey(1), pSelf, null);
    await db.query("update public.meetings set status=$1 where id=$2", [
      status,
      m.meetingId,
    ]);
    await expect(
      rpc(self, "confirm_participant", [pid, "confirmed", null, 1]),
    ).rejects.toThrow(/Meeting closed/);
    await expect(
      rpc(production, "remove_block_participant", [pid, 1]),
    ).rejects.toThrow(/Meeting closed/);
    expect(
      (await list(production, m.meetingId)).find((r) => r.id === pid)?.status,
    ).toBe("pending");
    expect(
      (await list(production, m.meetingId)).find((r) => r.id === pid),
    ).toMatchObject({ canConfirm: false, canRemove: false });
  },
);

it("rejects stale responses and stale removals without changing the winner", async () => {
  const m = await meeting();
  const pid = await add(production, m.meetingId, blockKey(1), pSelf, null);
  await rpc(self, "confirm_participant", [pid, "confirmed", null, 1]);
  await expect(
    rpc(production, "confirm_participant", [
      pid,
      "unavailable",
      "Pantalla vieja",
      1,
    ]),
  ).rejects.toThrow(/Participant version conflict/);
  await expect(
    rpc(production, "remove_block_participant", [pid, 1]),
  ).rejects.toThrow(/Participant version conflict/);
  expect(
    (await list(production, m.meetingId)).find((r) => r.id === pid),
  ).toMatchObject({ status: "confirmed", version: 2 });
});

it("exposes response history only through the original row audience", async () => {
  const m = await meeting();
  const pid = await add(production, m.meetingId, blockKey(1), pSelf, null);
  await rpc(self, "confirm_participant", [
    pid,
    "unavailable",
    "Motivo privado",
    1,
  ]);
  const mine = (await list(self, m.meetingId)).find((r) => r.id === pid);
  expect(mine).toMatchObject({
    history: [
      { event: "created", status: "pending" },
      { event: "responded", status: "unavailable", note: "Motivo privado" },
    ],
  });
  expect(JSON.stringify(mine)).not.toContain(self);
  expect(await list(stranger, m.meetingId)).toEqual([]);
  await expect(list(outsider, m.meetingId)).rejects.toThrow(/Forbidden/);
  await expect(
    rpc(self, "confirm_participant", [pid, "confirmed", null, null]),
  ).rejects.toThrow(/version conflict/);
  await expect(
    rpc(self, "confirm_participant", [pid, "confirmed", null]),
  ).rejects.toThrow(/does not exist/);
  await expect(
    rpc(production, "remove_block_participant", [pid]),
  ).rejects.toThrow(/does not exist/);
});

it("checks unavailability and reuses an explicitly justified exception", async () => {
  const m = await meeting();
  await db.query(
    "insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values($1,$2,'2029-10-01','2029-10-01')",
    [org, pNoAccount],
  );
  try {
    await expect(
      add(production, m.meetingId, blockKey(1), pNoAccount, null),
    ).rejects.toThrow(/Person unavailable/);
    await rpc(production, "justify_unavailable_assignment", [
      m.meetingId,
      pNoAccount,
      "Excepción acordada con la persona",
    ]);
    await expect(
      add(production, m.meetingId, blockKey(1), pNoAccount, null),
    ).resolves.toBeTruthy();
  } finally {
    await db.query(
      "delete from public.person_unavailability where org_id=$1 and person_id=$2",
      [org, pNoAccount],
    );
  }
});

it("includes simultaneous participants in the existing justified conflict flow", async () => {
  const first = await meeting();
  const second = await meeting();
  await add(production, first.meetingId, blockKey(1), pSelf, null);
  await add(production, second.meetingId, blockKey(1), pSelf, null);
  const conflicts = (await rpc(production, "get_staffing_conflicts", [
    first.meetingId,
  ])) as { fingerprint: string; justification: string | null }[];
  expect(conflicts.length).toBeGreaterThan(0);
  expect(conflicts[0].justification).toBeNull();
  await rpc(production, "justify_staffing_conflict", [
    first.meetingId,
    conflicts[0].fingerprint,
    "La persona acordó cubrir ambos momentos",
  ]);
  const justified = (await rpc(production, "get_staffing_conflicts", [
    first.meetingId,
  ])) as { fingerprint: string; justification: string | null }[];
  expect(
    justified.find((r) => r.fingerprint === conflicts[0].fingerprint)
      ?.justification,
  ).toBe("La persona acordó cubrir ambos momentos");
});

it("captures individual participants for feedback when the live starts", async () => {
  const m = await meeting();
  await add(production, m.meetingId, blockKey(1), pSelf, null);
  const away = await add(
    production,
    m.meetingId,
    blockKey(2),
    pNoAccount,
    null,
  );
  await rpc(production, "confirm_participant", [away, "unavailable", null, 1]);
  await rpc(operator, "transition_live", [
    m.meetingId,
    0,
    crypto.randomUUID(),
    "start",
  ]);
  const captured = (
    await db.query<{ person_id: string }>(
      "select person_id from private.live_participants where meeting_id=$1",
      [m.meetingId],
    )
  ).rows.map((r) => r.person_id);
  expect(captured).toContain(pSelf);
  expect(captured).not.toContain(pNoAccount);
  await add(production, m.meetingId, blockKey(2), pReferent, null);
  expect(
    (
      await db.query(
        "select id from private.live_participants where meeting_id=$1 and person_id=$2",
        [m.meetingId, pReferent],
      )
    ).rows,
  ).toHaveLength(1);
  await rpc(production, "remove_block_participant", [
    (await list(production, m.meetingId)).find((r) => r.status === "pending")!
      .id,
    1,
  ]);
  expect(
    (
      await db.query(
        "select id from private.live_participants where meeting_id=$1 and person_id=$2",
        [m.meetingId, pSelf],
      )
    ).rows,
  ).toHaveLength(1);
});
