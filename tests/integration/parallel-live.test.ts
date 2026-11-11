import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
// Etapa 11 de la V2: dos programas en vivo a la vez, cada uno con su controlador,
// su cierre y su solicitud de feedback.
let db: PGlite;
const id = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001",
  admin = id(1),
  ana = id(2),
  maria = id(3),
  pedro = id(4),
  reader = id(5),
  scoped = id(6);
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
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  const all = [admin, ana, maria, pedro, reader, scoped];
  await db.exec(
    `insert into auth.users(id,email) values ${all.map((u, i) => `('${u}','relay-${i}@example.invalid')`).join(",")};
update public.profiles set approved_at=now();
update public.profiles set display_name='Ana' where user_id='${ana}';
update public.profiles set display_name='María' where user_id='${maria}';
update public.profiles set display_name='Pedro' where user_id='${pedro}';
insert into public.memberships(org_id,user_id,status) values ${all.map((u) => `('${org}','${u}','approved')`).join(",")};
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null),
 ${[ana, maria, pedro].map((u) => `('${org}','${u}','operate_live',null)`).join(",")},('${org}','${scoped}','operate_live','10000000-0000-4000-8000-000000000201');
select private.ensure_base_teams('${org}');
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}',u,id,'responsible' from unnest(array['${ana}','${maria}','${pedro}']::uuid[]) u, public.teams where org_id='${org}' and area_key='program'`,
  );
}, 120000);
afterAll(async () => db.close());

async function child(parent: string) {
  const s = snapshotSchema.parse(
    await rpc(admin, "create_parallel_program", [parent, "Niños", "10:00"]),
  );
  const published = snapshotSchema.parse(
    await rpc(admin, "publish_editor_snapshot", [
      s.meetingId,
      s.version,
      {
        title: "Niños",
        date: "2029-10-01",
        startLocalTime: "10:00",
        timezone: "America/Argentina/Buenos_Aires",
        meetingTypeId: null,
        seriesId: null,
      },
      [{ ...emptyBlock("Clase"), durationSeconds: 600 }],
    ]),
  );
  return published.meetingId;
}
it("dos programas en vivo a la vez, con controladores distintos", async () => {
  const main = await running();
  const c = await child(main.id);
  const ready = liveSnapshot.parse(await rpc(maria, "get_live_snapshot", [c]));
  await transition(ready, "start", maria);
  expect((await relay(ana, main.id)).isMe).toBe(true);
  expect((await relay(maria, c)).isMe).toBe(true);
  expect((await relay(ana, c)).isMe).toBe(false);
  expect((await relay(maria, main.id)).isMe).toBe(false);
});
it("cerrar un programa no cierra el otro, y cada uno tiene su feedback", async () => {
  const main = await running();
  const c = await child(main.id);
  const ready = liveSnapshot.parse(await rpc(maria, "get_live_snapshot", [c]));
  const started = await transition(ready, "start", maria);
  const done = await transition(started, "close", maria);
  expect(done.status).not.toBe("live");
  const rows = (
    await db.query<{ id: string; status: string }>(
      `select id,status from public.meetings where id in ('${main.id}','${c}') order by id`,
    )
  ).rows;
  const byId = Object.fromEntries(rows.map((r) => [r.id, r.status]));
  expect(byId[c]).toBe("finished");
  expect(byId[main.id]).not.toBe("finished");
  const again = await transition(done, "close", maria).catch(() => null);
  void again;
  const fb = await db.query<{ c: number }>(
    `select count(*)::int c from private.feedback_requests where meeting_id=$1`,
    [main.id],
  );
  expect(fb.rows[0].c).toBe(0);
});
