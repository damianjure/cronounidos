import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
// E15 T5: reanudar la jornada interrumpida y «Cerrar jornada».
let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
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
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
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

const status = async (m: string) =>
  (
    await db.query<{ s: string; c: string | null; a: string | null }>(
      `select status s, closed_at::text c, active_block_id::text a from public.meeting_live_state where meeting_id='${m}'`,
    )
  ).rows[0];
type Options = {
  interrupted: {
    id: string;
    name: string;
    durationSeconds: number;
    executedSeconds: number;
    remainingSeconds: number;
  } | null;
  pending: { id: string; name: string; durationSeconds: number }[];
};
const options = async (u: string, m: string) =>
  (await rpc(u, "get_live_resume_options", [m])) as Options;
// Runs the block for `ranSeconds`, interrupts the live (leaving the activity
// interrupted) and lets `pausedSeconds` of interruption go by.
async function interrupted(ranSeconds: number, pausedSeconds: number) {
  const { id: m, s } = await running();
  await db.exec(
    `update private.block_executions set actual_started_at=actual_started_at-interval '${ranSeconds} seconds' where meeting_id='${m}'`,
  );
  await rpc(ana, "request_live_interruption", [m]);
  await rpc(ana, "confirm_live_interruption", [m, "interrupt"]);
  await db.exec(
    `update private.block_executions set interrupted_at=interrupted_at-interval '${pausedSeconds} seconds',actual_started_at=actual_started_at-interval '${pausedSeconds} seconds' where meeting_id='${m}' and interrupted_at is not null`,
  );
  return { m, s };
}
const elapsed = async (m: string, block: string) =>
  Number(
    (
      await db.query<{ e: string }>(
        `select extract(epoch from clock_timestamp()-actual_started_at) e from private.block_executions where meeting_id='${m}' and block_id='${block}'`,
      )
    ).rows[0].e,
  );

it("E15 T5: una actividad de 10 min interrumpida a los 4 propone 6 min restantes y lista las pendientes", async () => {
  const { m } = await interrupted(240, 0);
  const o = await options(ana, m);
  expect(o.interrupted).toMatchObject({
    name: "Primera",
    durationSeconds: 600,
  });
  expect(Math.abs(o.interrupted!.executedSeconds - 240)).toBeLessThan(5);
  expect(Math.abs(o.interrupted!.remainingSeconds - 360)).toBeLessThan(5);
  expect(o.pending.map((p) => p.name)).toEqual(["Segunda"]);
  await expect(options(carlos, m)).rejects.toThrow(/Forbidden/);
});

it("E15 T5: continuar la actividad no cuenta la pausa; el restante solo se puede ampliar", async () => {
  const { m } = await interrupted(240, 600);
  const o = await options(ana, m);
  const block = o.interrupted!.id;
  expect(await rpc(ana, "resume_live", [m, block, null])).toMatchObject({
    ok: true,
  });
  const st = await status(m);
  expect(st).toMatchObject({ s: "running", c: null, a: block });
  // 240 s of execution before the pause, none counted for the 600 s paused.
  expect(Math.abs((await elapsed(m, block)) - 240)).toBeLessThan(5);
  const adjusted = await interrupted(240, 0);
  const b2 = (await options(ana, adjusted.m)).interrupted!.id;
  // Less than the proposed 360 s would falsify the real start: refused.
  await expect(rpc(ana, "resume_live", [adjusted.m, b2, 120])).rejects.toThrow(
    /remaining/i,
  );
  await rpc(ana, "resume_live", [adjusted.m, b2, 480]);
  expect(Math.abs((await elapsed(adjusted.m, b2)) - 120)).toBeLessThan(5);
});

it("E15 T5: el tiempo restante no puede pasar la duración; excedida pide tiempo adicional", async () => {
  const { m } = await interrupted(240, 0);
  const block = (await options(ana, m)).interrupted!.id;
  await expect(rpc(ana, "resume_live", [m, block, 601])).rejects.toThrow(
    /remaining/i,
  );
  await expect(rpc(ana, "resume_live", [m, block, 0])).rejects.toThrow(
    /remaining/i,
  );
  const over = await interrupted(700, 0);
  const b2 = (await options(ana, over.m)).interrupted!;
  expect(b2.remainingSeconds).toBe(0);
  await expect(rpc(ana, "resume_live", [over.m, b2.id, null])).rejects.toThrow(
    /remaining/i,
  );
  await rpc(ana, "resume_live", [over.m, b2.id, 120]);
  expect((await status(over.m)).s).toBe("running");
});

it("E15 T5: pasar a otra pendiente deja la interrumpida terminada al interrumpirse", async () => {
  const { m } = await interrupted(240, 300);
  const o = await options(ana, m);
  const next = o.pending[0].id;
  await rpc(ana, "resume_live", [m, next, null]);
  expect((await status(m)).a).toBe(next);
  const rows = await db.query<{ n: string; ended: boolean; running: boolean }>(
    `select b.name n,e.actual_ended_at is not null ended,e.actual_ended_at is null running from private.block_executions e join public.meeting_blocks b on b.id=e.block_id where e.meeting_id='${m}' order by b.sort_order`,
  );
  expect(rows.rows).toEqual([
    { n: "Primera", ended: true, running: false },
    { n: "Segunda", ended: false, running: true },
  ]);
  // The ended activity stops at the interruption, not when the live resumed.
  const gap = await db.query<{ g: string }>(
    `select extract(epoch from (select actual_started_at from private.block_executions where meeting_id='${m}' and block_id=(select block_id from private.block_executions where meeting_id='${m}' order by actual_started_at limit 1)) ) g`,
  );
  expect(Number(gap.rows[0].g)).toBeGreaterThan(0);
  const dur = await db.query<{ d: string }>(
    `select extract(epoch from actual_ended_at-actual_started_at) d from private.block_executions where meeting_id='${m}' order by actual_started_at limit 1`,
  );
  expect(Math.abs(Number(dur.rows[0].d) - 240)).toBeLessThan(5);
});

it("E15 T5: reanudar exige estar interrumpida y poder liderar; avisa a las personas asignadas", async () => {
  const { id: m } = await running();
  await expect(rpc(ana, "resume_live", [m, null, null])).rejects.toThrow(
    /not interrupted/i,
  );
  await db.exec(
    `insert into private.assignment_notice_state(assignment_id,user_id,org_id,meeting_id,visible,payload_json)
     select gen_random_uuid(),u,'${org}','${m}',true,'{"title":"Reunión ficticia","date":"2029-10-01"}'::jsonb
     from unnest(array['${pedro}','${ana}']::uuid[]) u`,
  );
  await rpc(ana, "request_live_interruption", [m]);
  await rpc(ana, "confirm_live_interruption", [m, "finish"]);
  await expect(rpc(carlos, "resume_live", [m, null, null])).rejects.toThrow(
    /Forbidden/,
  );
  await rpc(ana, "resume_live", [m, null, null]);
  const notes = await db.query<{ u: string }>(
    `select user_id::text u from public.assignment_notifications where meeting_id='${m}' and kind='live_resumed'`,
  );
  expect(notes.rows).toEqual([{ u: pedro }]);
  // Nothing was marked as closed by resuming: no feedback clock starts.
  expect((await status(m)).c).toBeNull();
});

it("E15 T5: «Cerrar jornada» desde interrumpida cierra de verdad, avisa y solo lo hace quien lidera", async () => {
  const { m } = await interrupted(240, 300);
  await db.exec(
    `insert into private.assignment_notice_state(assignment_id,user_id,org_id,meeting_id,visible,payload_json)
     select gen_random_uuid(),u,'${org}','${m}',true,'{"title":"Reunión ficticia","date":"2029-10-01"}'::jsonb
     from unnest(array['${pedro}']::uuid[]) u`,
  );
  await expect(rpc(carlos, "close_interrupted_live", [m])).rejects.toThrow(
    /Forbidden/,
  );
  await expect(rpc(ana, "resume_live", [m, null, null])).rejects.toThrow(
    /remaining|Activity/i,
  );
  expect(await rpc(ana, "close_interrupted_live", [m])).toMatchObject({
    ok: true,
  });
  const st = await status(m);
  expect(st.s).toBe("finished");
  expect(st.c).not.toBeNull();
  const meet = await db.query<{ s: string }>(
    `select status s from public.meetings where id='${m}'`,
  );
  expect(meet.rows[0].s).toBe("finished");
  const ended = await db.query<{ d: string; byClose: boolean }>(
    `select extract(epoch from actual_ended_at-actual_started_at) d, ended_by_close "byClose" from private.block_executions where meeting_id='${m}'`,
  );
  expect(Math.abs(Number(ended.rows[0].d) - 240)).toBeLessThan(5);
  expect(ended.rows[0].byClose).toBe(false);
  const notes = await db.query<{ u: string }>(
    `select user_id::text u from public.assignment_notifications where meeting_id='${m}' and kind='meeting_closed'`,
  );
  expect(notes.rows).toEqual([{ u: pedro }]);
  const ev = await db.query<{ c: string }>(
    `select actor_user_id::text c from private.meeting_live_events where meeting_id='${m}' and command='close'`,
  );
  expect(ev.rows).toEqual([{ c: ana }]);
  await expect(rpc(ana, "close_interrupted_live", [m])).rejects.toThrow(
    /not interrupted/i,
  );
});

it("E15 T5: una parte iniciada tarde no queda con inicio en el futuro al reanudar", async () => {
  const { m } = await interrupted(500, 0);
  const block = (await options(ana, m)).interrupted!.id;
  // The part started 100 s before the interruption (late in the activity).
  // Published content is immutable: the fixture skips that trigger.
  await db.exec(
    `set session_replication_role=replica;insert into public.block_parts(org_id,block_id,sort_order,title,duration_seconds) values('${org}','${block}',0,'Parte tardía',100);
insert into private.part_executions(meeting_id,part_id,block_id,actual_started_at)
 select '${m}',p.id,'${block}',e.interrupted_at-interval '100 seconds' from public.block_parts p,private.block_executions e where p.block_id='${block}' and e.block_id='${block}';reset session_replication_role`,
  );
  await rpc(ana, "resume_live", [m, block, 580]);
  const r = await db.query<{ future: boolean }>(
    `select actual_started_at>clock_timestamp() future from private.part_executions where block_id='${block}'`,
  );
  expect(r.rows).toEqual([{ future: false }]);
});

it("R-6: la foto del vivo trae interruptedAt solo mientras está interrumpido", async () => {
  const { m } = await interrupted(240, 30);
  const frozen = liveSnapshot.parse(await rpc(ana, "get_live_snapshot", [m]));
  expect(frozen.status).toBe("interrupted");
  expect(frozen.interruptedAt).not.toBeNull();
  const block = (await options(ana, m)).interrupted!.id;
  await rpc(ana, "resume_live", [m, block, null]);
  const back = liveSnapshot.parse(await rpc(ana, "get_live_snapshot", [m]));
  expect(back.status).toBe("running");
  expect(back.interruptedAt).toBeNull();
});

it("R-9: quién cerró queda en la foto del vivo (solo operadores) y en el resumen", async () => {
  const { m } = await interrupted(240, 30);
  const open = liveSnapshot.parse(await rpc(ana, "get_live_snapshot", [m]));
  expect(open.closedBy).toBeNull();
  await rpc(ana, "close_interrupted_live", [m]);
  const closed = liveSnapshot.parse(await rpc(ana, "get_live_snapshot", [m]));
  expect(closed.status).toBe("finished");
  expect(closed.closedBy).toBe("Ana");
  // A reader without operate or plan never sees the name.
  const seen = liveSnapshot.parse(await rpc(reader, "get_live_snapshot", [m]));
  expect(seen.closedBy).toBeNull();
  const summary = (await rpc(admin, "meeting_summary", [m])) as {
    closedBy: string | null;
  };
  expect(summary.closedBy).toBe("Ana");
});
