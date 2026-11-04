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
  contentReader = id(7),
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
const partId = (n: number) =>
  `a0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const parts = [
  {
    clientKey: partId(1),
    title: "Presentación de bautizados",
    personId: null,
    durationSeconds: 300,
    note: "Pasar lista",
    areaNotes: {},
  },
  {
    clientKey: partId(2),
    title: "Bautismo",
    personId: null,
    durationSeconds: 600,
    note: "",
    areaNotes: {},
  },
];
async function meeting(withParts = true, partsOverride: unknown = parts) {
  const meta = {
    title: "Reunión ficticia con partes",
    date: "2029-10-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  let s = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, meta, null]),
  );
  const raw = (await rpc(admin, "publish_editor_snapshot", [
    s.meetingId,
    s.version,
    meta,
    [
      {
        ...emptyBlock("Bautismo"),
        durationSeconds: 900,
        ...(withParts ? { parts: partsOverride } : {}),
      },
      { ...emptyBlock("Segunda actividad"), durationSeconds: 300 },
    ],
  ])) as { blocks: unknown[] };
  s = snapshotSchema.parse(raw);
  return { ...s, raw };
}
async function snapshot(user: string, meetingId: string) {
  return liveSnapshot.parse(await rpc(user, "get_live_snapshot", [meetingId]));
}
async function transition(
  s: LiveSnapshot,
  command: string,
  user = operator,
  request = crypto.randomUUID(),
) {
  return liveSnapshot.parse(
    await rpc(user, "transition_live", [
      s.meetingId,
      s.version,
      request,
      command,
    ]),
  );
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
    `insert into public.organizations(id,name,slug) values('${other}','Otra org ficticia','live-other');insert into auth.users(id,email) values ${[admin, reader, operator, scoped, pending, outsider, contentReader].map((user, i) => `('${user}','live-${i}@example.invalid')`).join(",")};update public.profiles set approved_at=now() where user_id<>'${pending}';insert into public.memberships(org_id,user_id,status) values ${[admin, reader, operator, scoped, pending, contentReader].map((user) => `('${org}','${user}','${user === pending ? "pending" : "approved"}')`).join(",")},('${other}','${outsider}','approved');insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null),('${org}','${operator}','operate_live',null),('${org}','${contentReader}','read_agenda',null),('${org}','${contentReader}','read_content',null),('${org}','${scoped}','operate_live','10000000-0000-4000-8000-000000000201'),('${other}','${outsider}','administer',null);`,
  );
  // Slice 7 (S8): only the Responsable de Programa or Admin start and close
  // the live, so the operator of this suite is a Responsable de Programa.
  await db.exec(`select private.ensure_base_teams('${org}');
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}','${operator}',id,'responsible' from public.teams where org_id='${org}' and area_key='program'`);
});
afterAll(async () => db.close());

async function start(s: { meetingId: string; version: number }) {
  return transition(s as LiveSnapshot, "start");
}
const partsOf = (s: LiveSnapshot) => s.blocks[0].parts ?? [];
const statuses = (s: LiveSnapshot) => partsOf(s).map((p) => p.status);

it("saves ordered parts through the editor and returns them in the snapshot", async () => {
  const m = await meeting();
  const published = (m.raw as { blocks: { parts: { title: string }[] }[] })
    .blocks[0].parts;
  expect(published.map((p) => p.title)).toEqual([
    "Presentación de bautizados",
    "Bautismo",
  ]);
});
it("rejects parts whose durations do not add up to the block", async () => {
  await expect(
    meeting(true, [{ ...parts[0], durationSeconds: 100 }]),
  ).rejects.toThrow(/Invalid parts/);
});
it("starts on the first part and Siguiente parte advances inside the block", async () => {
  const m = await meeting();
  const s0 = await snapshot(operator, m.meetingId);
  const s1 = await start(s0);
  expect(s1.activePartId).toBe(partsOf(s1)[0].id);
  expect(statuses(s1)).toEqual(["running", "pending"]);
  const s2 = await transition(s1, "next_part");
  expect(s2.activeBlockId).toBe(s1.activeBlockId);
  expect(s2.activePartId).toBe(partsOf(s2)[1].id);
  expect(statuses(s2)).toEqual(["finished", "running"]);
});
it("the last part moves on to the next block", async () => {
  const m = await meeting();
  let s = await start(await snapshot(operator, m.meetingId));
  s = await transition(s, "next_part");
  s = await transition(s, "next_part");
  expect(s.activeBlockId).toBe(s.blocks[1].id);
  expect(s.activePartId).toBeNull();
  expect(statuses(s)).toEqual(["finished", "finished"]);
});
it("a retried request does not advance twice and a stale version conflicts", async () => {
  const m = await meeting();
  const s1 = await start(await snapshot(operator, m.meetingId));
  const request = crypto.randomUUID();
  const a = await transition(s1, "next_part", operator, request);
  const b = await transition(s1, "next_part", operator, request);
  expect(b.version).toBe(a.version);
  expect(b.activePartId).toBe(a.activePartId);
  await expect(transition(s1, "next_part")).rejects.toThrow(/conflict/i);
});
it("next_part needs the controller, a running meeting and parts", async () => {
  const m = await meeting();
  const ready = await snapshot(operator, m.meetingId);
  await expect(transition(ready, "next_part")).rejects.toThrow(/not running/i);
  const s1 = await start(ready);
  await expect(transition(s1, "next_part", reader)).rejects.toThrow(
    /Forbidden/,
  );
  const simple = await meeting(false);
  const t1 = await start(await snapshot(operator, simple.meetingId));
  await expect(transition(t1, "next_part")).rejects.toThrow(/No parts/);
});
it("Siguiente (next) skips the remaining parts and finishes the block", async () => {
  const m = await meeting();
  let s = await start(await snapshot(operator, m.meetingId));
  s = await transition(s, "next");
  expect(s.activePartId).toBeNull();
  expect(statuses(s)).toEqual(["finished", "finished"]);
});
it("keeps operator notes out of the other readers snapshot", async () => {
  const m = await meeting();
  const s = await start(await snapshot(operator, m.meetingId));
  expect(partsOf(s)[0].note).toBe("Pasar lista");
  const r = await snapshot(reader, m.meetingId);
  expect(partsOf(r)[0].note).toBeNull();
  expect(JSON.stringify(r)).not.toContain("Pasar lista");
});

it("denies raw parts reads even with read_content or administer", async () => {
  const m = await meeting();
  const block = (await snapshot(operator, m.meetingId)).blocks[0];
  for (const user of [
    contentReader,
    admin,
    reader,
    operator,
    pending,
    outsider,
    null,
  ]) {
    await db.exec(
      `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
    );
    try {
      await expect(
        db.query(
          "select note, area_notes from public.block_parts where block_id=$1",
          [block.id],
        ),
      ).rejects.toMatchObject({ code: "42501" });
    } finally {
      await db.exec("reset role");
    }
  }
  // Privileged editor and live projections continue to work after revoking
  // the raw table grant; no change to the frozen published content is needed.
  expect(partsOf(await snapshot(operator, m.meetingId))[0].note).toBe(
    "Pasar lista",
  );
  expect(
    partsOf(await snapshot(contentReader, m.meetingId))[0].note,
  ).toBeNull();
});

it("returns only the caller's area indications, never another area's", async () => {
  const team = "10000000-0000-4000-8000-000000000201";
  const otherTeam = "10000000-0000-4000-8000-000000000202";
  await db.query(
    "insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values($1,$2,$3,'responsible',$4) on conflict do nothing",
    [org, contentReader, team, admin],
  );
  const m = await meeting(true, [
    {
      ...parts[0],
      areaNotes: {
        [team]: "Indicación propia",
        [otherTeam]: "Indicación ajena",
      },
    },
    parts[1],
  ]);
  const own = partsOf(await snapshot(contentReader, m.meetingId))[0];
  expect(own.areaNotes).toEqual({ [team]: "Indicación propia" });
  expect(JSON.stringify(own)).not.toContain("Indicación ajena");
  expect(partsOf(await snapshot(operator, m.meetingId))[0].areaNotes).toEqual({
    [team]: "Indicación propia",
    [otherTeam]: "Indicación ajena",
  });
});

it("checks availability for a named part rather than bypassing assignments", async () => {
  const person = id(50);
  await db.query(
    "insert into public.people(id,org_id,first_name,last_name) values($1,$2,'Persona','Parte')",
    [person, org],
  );
  await db.query(
    "insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values($1,$2,'2029-10-01','2029-10-01')",
    [org, person],
  );
  await expect(
    meeting(true, [{ ...parts[0], personId: person }, parts[1]]),
  ).rejects.toThrow(/Person unavailable/);
  await db.query(
    "delete from public.person_unavailability where person_id=$1",
    [person],
  );
  const first = await meeting(true, [
    { ...parts[0], personId: person },
    parts[1],
  ]);
  await meeting(true, [{ ...parts[0], personId: person }, parts[1]]);
  const conflicts = (await rpc(admin, "get_staffing_conflicts", [
    first.meetingId,
  ])) as { description: string }[];
  expect(conflicts.some((c) => c.description.includes("Parte"))).toBe(true);
  await start(await snapshot(operator, first.meetingId));
  expect(
    (
      await db.query(
        "select id from private.live_participants where meeting_id=$1 and person_id=$2",
        [first.meetingId, person],
      )
    ).rows,
  ).toHaveLength(1);
});
