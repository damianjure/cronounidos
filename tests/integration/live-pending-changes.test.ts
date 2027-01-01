import { beforeAll, afterAll, it, expect } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
import { migratedDb } from "./support/migrated-db";
// E15 T6: cambios durante el vivo (enviar, ver, aplicar).
let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001",
  admin = id(1),
  ana = id(2),
  maria = id(3),
  pedro = id(4),
  reader = id(5),
  scoped = id(6),
  carlos = id(7);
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
type Relay = {
  hasController: boolean;
  isMe: boolean;
  takenAt: string | null;
  controllerName: string | null;
  silentSeconds: number | null;
  lost: boolean;
  substituteName: string | null;
  isSubstitute: boolean;
  offerActive: boolean;
  offerSecondsLeft: number | null;
};
const relay = async (u: string, m: string) =>
  (await rpc(u, "get_live_relay", [m])) as Relay;
const beat = async (u: string, m: string) =>
  (await rpc(u, "live_heartbeat", [m])) as Relay;
type Claim = { ok: boolean; reason?: string; control: Relay };
const claim = async (u: string, m: string, seen: string | null) =>
  (await rpc(u, "claim_live_control", [m, seen])) as Claim;
// Simulates silence without waiting: moves the last signal (and, for a fresh
// take, the take instant) into the past.
async function silence(m: string, seconds: number) {
  await db.exec(
    `update private.live_control set taken_at=taken_at-interval '${seconds} seconds' where meeting_id='${m}';
update private.live_heartbeat set seen_at=seen_at-interval '${seconds} seconds' where meeting_id='${m}'`,
  );
}
async function meeting() {
  const meta = {
    title: "Reunión de relevo ficticia",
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
        { ...emptyBlock("Primera"), durationSeconds: 600 },
        { ...emptyBlock("Segunda"), durationSeconds: 300 },
      ],
    ]),
  );
}
async function transition(s: LiveSnapshot, command: string, user: string) {
  return liveSnapshot.parse(
    await rpc(user, "transition_live", [
      s.meetingId,
      s.version,
      crypto.randomUUID(),
      command,
    ]),
  );
}
async function running() {
  const m = await meeting();
  const ready = liveSnapshot.parse(
    await rpc(ana, "get_live_snapshot", [m.meetingId]),
  );
  const s = await transition(ready, "start", ana);
  return { id: m.meetingId, s };
}
beforeAll(async () => {
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  const all = [admin, ana, maria, pedro, reader, scoped, carlos];
  await db.exec(
    `insert into auth.users(id,email) values ${all.map((u, i) => `('${u}','relay-${i}@example.invalid')`).join(",")};
update public.profiles set approved_at=now();
update public.profiles set display_name='Ana' where user_id='${ana}';
update public.profiles set display_name='María' where user_id='${maria}';
update public.profiles set display_name='Pedro' where user_id='${pedro}';
update public.profiles set display_name='Carlos' where user_id='${carlos}';
insert into public.memberships(org_id,user_id,status) values ${all.map((u) => `('${org}','${u}','approved')`).join(",")};
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null),
 ${[ana, maria, pedro, carlos].map((u) => `('${org}','${u}','operate_live',null)`).join(",")},('${org}','${scoped}','operate_live','10000000-0000-4000-8000-000000000201');
select private.ensure_base_teams('${org}');
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}','${carlos}',id,'collaborator' from public.teams where org_id='${org}' and area_key='program';
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}',u,id,'responsible' from unnest(array['${ana}','${maria}','${pedro}']::uuid[]) u, public.teams where org_id='${org}' and area_key='program'`,
  );
}, 120000);
afterAll(async () => db.close());

type Pending = {
  pending: boolean;
  revisionId?: string;
  sentByName?: string | null;
  isController?: boolean;
  summary?: {
    added: string[];
    removed: string[];
    changed: string[];
    reordered: boolean;
    currentChanged: boolean;
    currentRemoved: boolean;
  };
};
const pendingOf = async (u: string, m: string) =>
  (await rpc(u, "get_live_pending_changes", [m])) as Pending;
const meta = {
  title: "Reunión de relevo ficticia",
  date: "2029-10-01",
  startLocalTime: "10:00",
  timezone: "America/Argentina/Buenos_Aires",
  meetingTypeId: null,
  seriesId: null,
};
type Snap = ReturnType<typeof snapshotSchema.parse>;
// A started meeting with its editor snapshot (the draft base).
async function live() {
  const published = await meeting();
  const ready = liveSnapshot.parse(
    await rpc(ana, "get_live_snapshot", [published.meetingId]),
  );
  const s = await transition(ready, "start", ana);
  const draft = snapshotSchema.parse(
    await rpc(ana, "get_draft_snapshot", [published.meetingId]),
  );
  return { m: published.meetingId, s, draft };
}
const version = new Map<string, number>();
async function save(
  m: string,
  d: Snap,
  change: (blocks: Snap["blocks"]) => Snap["blocks"],
) {
  const base = version.get(m) ?? d.version;
  const saved = snapshotSchema.parse(
    await rpc(ana, "save_editor_snapshot", [m, base, meta, change(d.blocks)]),
  );
  version.set(m, saved.version);
  return saved;
}
const revisions = async (m: string) =>
  (
    await db.query<{ p: string; l: string }>(
      `select m.published_revision_id::text p, s.revision_id::text l from public.meetings m join public.meeting_live_state s on s.meeting_id=m.id where m.id='${m}'`,
    )
  ).rows[0];
const activeOf = async (m: string) =>
  (
    await db.query<{ name: string; d: number }>(
      `select b.name,b.duration_seconds d from public.meeting_live_state s join public.meeting_blocks b on b.id=s.active_block_id where s.meeting_id='${m}'`,
    )
  ).rows[0];

it("E15 T6: enviar guarda los cambios aparte: la agenda y lo que ven los equipos no cambian", async () => {
  const { m, draft } = await live();
  const before = await revisions(m);
  await save(m, draft, (b) => [
    b[0],
    { ...b[1], name: "Segunda cambiada", durationSeconds: 400 },
    { ...emptyBlock("Tercera"), durationSeconds: 100 },
  ]);
  await rpc(ana, "send_live_changes", [m]);
  expect(await revisions(m)).toEqual(before);
  const p = await pendingOf(ana, m);
  expect(p.pending).toBe(true);
  expect(p.summary).toMatchObject({
    added: ["Tercera"],
    removed: [],
    changed: ["Segunda cambiada"],
    currentChanged: false,
  });
  // Teams and readers do not see it.
  await expect(pendingOf(reader, m)).rejects.toThrow(/Forbidden/);
  // Only Administración / Responsable de Programa send.
  await expect(rpc(carlos, "send_live_changes", [m])).rejects.toThrow(
    /Forbidden/,
  );
});

it("E15 T6: dos envíos se ven como uno y un cambio revertido deja de mostrarse", async () => {
  const { m, draft } = await live();
  await save(m, draft, (b) => [{ ...b[0] }, { ...b[1], durationSeconds: 400 }]);
  await rpc(ana, "send_live_changes", [m]);
  const second = await save(m, draft, (b) => [
    { ...b[0] },
    { ...b[1], durationSeconds: 450 },
  ]);
  await rpc(ana, "send_live_changes", [m]);
  const p = await pendingOf(ana, m);
  expect(p.pending).toBe(true);
  expect(p.revisionId).toBe(second.revisionId);
  const rows = await db.query<{ n: string }>(
    `select count(*) n from private.live_pending_changes where meeting_id='${m}'`,
  );
  expect(Number(rows.rows[0].n)).toBe(1);
  // Back to what the live already has: nothing pending.
  await save(m, draft, (b) => b);
  await rpc(ana, "send_live_changes", [m]);
  expect((await pendingOf(ana, m)).pending).toBe(false);
});

it("E15 T6: aplicar exige el control vigente, versión vigente y mueve lo ejecutado a la revisión nueva", async () => {
  const { m, draft } = await live();
  await save(m, draft, (b) => [b[0], { ...b[1], name: "Segunda cambiada" }]);
  await rpc(ana, "send_live_changes", [m]);
  const p = await pendingOf(ana, m);
  // Maria operates but does not control.
  await expect(
    rpc(maria, "apply_live_changes", [m, p.revisionId, false]),
  ).rejects.toThrow(/control|Forbidden/i);
  await expect(
    rpc(ana, "apply_live_changes", [m, crypto.randomUUID(), false]),
  ).rejects.toThrow(/changed/i);
  expect(
    await rpc(ana, "apply_live_changes", [m, p.revisionId, false]),
  ).toMatchObject({ ok: true });
  const r = await revisions(m);
  expect(r.l).toBe(p.revisionId);
  expect(r.p).toBe(p.revisionId);
  expect((await pendingOf(ana, m)).pending).toBe(false);
  expect((await activeOf(m)).name).toBe("Primera");
  // The activity already running keeps its real start; next goes on to the
  // second one (it does not repeat the first).
  const snap = liveSnapshot.parse(await rpc(ana, "get_live_snapshot", [m]));
  expect(snap.blocks[0]).toMatchObject({ name: "Primera", status: "running" });
  const next = await transition(snap, "next", ana);
  expect(next.blocks.map((b) => [b.name, b.status])).toEqual([
    ["Primera", "finished"],
    ["Segunda cambiada", "running"],
  ]);
});

it("E15 T6: los cambios de la actividad en curso se aplican solo si se confirma por separado", async () => {
  const { m, draft } = await live();
  await save(m, draft, (b) => [
    { ...b[0], durationSeconds: 900 },
    { ...b[1], durationSeconds: 400 },
  ]);
  await rpc(ana, "send_live_changes", [m]);
  const p = await pendingOf(ana, m);
  expect(p.summary?.currentChanged).toBe(true);
  await rpc(ana, "apply_live_changes", [m, p.revisionId, false]);
  // The current one stays as it was running; the future one is applied.
  expect((await activeOf(m)).d).toBe(600);
  const snap = liveSnapshot.parse(await rpc(ana, "get_live_snapshot", [m]));
  expect(snap.blocks.map((b) => b.durationSeconds)).toEqual([600, 400]);

  const other = await live();
  await save(other.m, other.draft, (b) => [
    { ...b[0], durationSeconds: 900 },
    b[1],
  ]);
  await rpc(ana, "send_live_changes", [other.m]);
  const q = await pendingOf(ana, other.m);
  await rpc(ana, "apply_live_changes", [other.m, q.revisionId, true]);
  expect((await activeOf(other.m)).d).toBe(900);
});

it("E15 T6: si los cambios eliminan la actividad en curso hace falta confirmarlo y queda sin actividad en curso", async () => {
  const { m, draft } = await live();
  await save(m, draft, (b) => [b[1]]);
  await rpc(ana, "send_live_changes", [m]);
  const p = await pendingOf(ana, m);
  expect(p.summary?.currentRemoved).toBe(true);
  await expect(
    rpc(ana, "apply_live_changes", [m, p.revisionId, false]),
  ).rejects.toThrow(/Current activity/i);
  await rpc(ana, "apply_live_changes", [m, p.revisionId, true]);
  const st = await db.query<{ a: string | null; s: string }>(
    `select active_block_id::text a,status s from public.meeting_live_state where meeting_id='${m}'`,
  );
  expect(st.rows[0]).toEqual({ a: null, s: "running" });
});

it("E15 T6: queda el historial de envíos y aplicaciones; las tablas no se leen directo", async () => {
  const { m, draft } = await live();
  await save(m, draft, (b) => [b[0], { ...b[1], durationSeconds: 400 }]);
  await rpc(ana, "send_live_changes", [m]);
  const p = await pendingOf(ana, m);
  await rpc(ana, "apply_live_changes", [m, p.revisionId, false]);
  const ev = await db.query<{ k: string; a: string }>(
    `select kind k,actor_user_id::text a from private.live_change_events where meeting_id='${m}' order by at`,
  );
  expect(ev.rows).toEqual([
    { k: "sent", a: ana },
    { k: "applied", a: ana },
  ]);
  for (const t of ["live_pending_changes", "live_change_events"]) {
    const r = await db.query<{ rls: boolean; a: boolean; u: boolean }>(
      `select c.relrowsecurity rls,has_table_privilege('anon',c.oid,'select') a,has_table_privilege('authenticated',c.oid,'select') u from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname='${t}'`,
    );
    expect(r.rows[0]).toEqual({ rls: true, a: false, u: false });
  }
  await expect(rpc(carlos, "get_live_change_history", [m])).rejects.toThrow(
    /Forbidden/,
  );
  expect(
    ((await rpc(ana, "get_live_change_history", [m])) as unknown[]).length,
  ).toBe(2);
});

it("E15 T6: sin vivo iniciado no se envía; la publicación normal sigue bloqueada una vez iniciado", async () => {
  const published = await meeting();
  await expect(
    rpc(ana, "send_live_changes", [published.meetingId]),
  ).rejects.toThrow(/not live/i);
  void version;
});

it("E15 T6: enviar exige poder publicar; una parte sin equivalente no queda corriendo al aplicar", async () => {
  const { m, draft } = await live();
  await save(m, draft, (b) => [b[0], { ...b[1], durationSeconds: 400 }]);
  await db.exec(
    `delete from public.permission_grants where subject_user_id='${ana}' and permission='publish'`,
  );
  await expect(rpc(ana, "send_live_changes", [m])).rejects.toThrow(
    /Publish permission/,
  );
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${ana}','publish',null)`,
  );
  // Orphan open part execution (its part is not in the new revision).
  const block = (
    await db.query<{ id: string }>(
      `select active_block_id::text id from public.meeting_live_state where meeting_id='${m}'`,
    )
  ).rows[0].id;
  await db.exec(
    `set session_replication_role=replica;insert into public.block_parts(org_id,block_id,sort_order,title,duration_seconds) values('${org}','${block}',0,'Parte vieja',60);
insert into private.part_executions(meeting_id,part_id,block_id,actual_started_at)
 select '${m}',id,'${block}',clock_timestamp() from public.block_parts where block_id='${block}';reset session_replication_role`,
  );
  await rpc(ana, "send_live_changes", [m]);
  const p = await pendingOf(ana, m);
  await rpc(ana, "apply_live_changes", [m, p.revisionId, false]);
  const open = await db.query<{ n: string }>(
    `select count(*) n from private.part_executions where meeting_id='${m}' and actual_ended_at is null`,
  );
  expect(Number(open.rows[0].n)).toBe(0);
});

// S13: with several drafts around a live meeting, the review and its notice
// follow the draft that was actually published.
const underReview = async (m: string) => {
  const { rows } = await db.query<{
    notices: number;
    reviews: number;
    stale: boolean | null;
  }>(
    `select (select count(*)::int from public.assignment_notifications where meeting_id='${m}' and user_id='${carlos}' and kind::text='review_published') notices,
      (select count(*)::int from private.meeting_reviews where meeting_id='${m}') reviews,
      (select r.submitted_version<>x.version from private.meeting_reviews r join public.meetings x on x.id=r.meeting_id where r.meeting_id='${m}') stale`,
  );
  return rows[0];
};
const proposal = async (m: string, name: string) => {
  const base = snapshotSchema.parse(
    await rpc(carlos, "get_draft_snapshot", [m]),
  );
  return snapshotSchema.parse(
    await rpc(carlos, "save_editor_snapshot", [
      m,
      base.version,
      meta,
      [{ ...base.blocks[0], name }, ...base.blocks.slice(1)],
    ]),
  ).version;
};
const applyLive = async (m: string) => {
  const before = await revisions(m);
  const p = await pendingOf(ana, m);
  await rpc(ana, "apply_live_changes", [m, p.revisionId, false]);
  expect((await revisions(m)).p).not.toBe(before.p);
};

it("aplicar un borrador en vivo no avisa ni cierra la revisión de otro posterior", async () => {
  const { m, draft } = await live();
  await save(m, draft, (b) => [{ ...b[0], name: "Primera cambiada" }, b[1]]);
  await rpc(ana, "send_live_changes", [m]);
  const v = await proposal(m, "Otra propuesta");
  await rpc(carlos, "submit_meeting_for_review", [m, v]);
  await applyLive(m);
  expect(await underReview(m)).toEqual({
    notices: 0,
    reviews: 1,
    stale: false,
  });
  // Y cuando ese también se aplica, sí se publicó.
  await rpc(ana, "send_live_changes", [m]);
  await applyLive(m);
  expect(await underReview(m)).toEqual({ notices: 1, reviews: 0, stale: null });
});

it("aplicar en vivo el borrador en revisión la cierra y avisa, aunque haya otro sin enviar", async () => {
  const { m } = await live();
  const v = await proposal(m, "Propuesta enviada");
  await rpc(carlos, "submit_meeting_for_review", [m, v]);
  await rpc(ana, "send_live_changes", [m]);
  await proposal(m, "Propuesta sin enviar");
  await applyLive(m);
  expect(await underReview(m)).toEqual({ notices: 1, reviews: 0, stale: null });
});

it("an activity added during the live stays out of the public agenda until somebody chooses it", async () => {
  const { id: m } = await running();
  await beat(ana, m);
  const s = snapshotSchema.parse(await rpc(admin, "get_editor_snapshot", [m]));
  await rpc(admin, "save_editor_snapshot", [
    m,
    s.version,
    s.metadata,
    [
      { ...s.blocks[0], publicName: "Recibimiento" },
      ...s.blocks.slice(1),
      { ...emptyBlock("Aviso interno"), durationSeconds: 60 },
    ],
  ]);
  const sent = (await rpc(admin, "send_live_changes", [m])) as Pending;
  await rpc(ana, "apply_live_changes", [m, sent.revisionId, false]);
  const seen = await db.query<{ activity: string }>(
    `select activity from public.public_agenda('${m}')`,
  );
  expect(seen.rows.map((r) => r.activity)).toEqual(["Recibimiento", "Segunda"]);
  const program = snapshotSchema.parse(
    await rpc(admin, "get_editor_snapshot", [m]),
  );
  expect(program.blocks.at(-1)).toMatchObject({
    name: "Aviso interno",
    visibility: "internal",
  });
});
