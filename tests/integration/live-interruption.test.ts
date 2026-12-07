import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
// E15 T3: interrumpir la jornada en vivo (solicitud, respuesta de quien controla,
// confirmación de Administración o Responsable de Programa, cancelación).
let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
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
// E15 T8: the Integrante de Programa takes the control only when it is free
// and he is confirmed in the meeting.
let carlosPerson: string | null = null;
async function carlosTakes(m: string) {
  if (!carlosPerson) {
    carlosPerson = (
      await db.query<{ id: string }>(
        `insert into public.people(org_id,first_name,last_name) values('${org}','Carlos','Integrante') returning id`,
      )
    ).rows[0].id;
    await db.exec(
      `update public.profiles set org_id='${org}',person_id='${carlosPerson}' where user_id='${carlos}'`,
    );
  }
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,block_id,person_id,status) select '${org}','${m}',b.id,'${carlosPerson}','confirmed' from public.meeting_blocks b join public.meetings mt on mt.published_revision_id=b.revision_id where mt.id='${m}' order by b.sort_order limit 1`,
  );
  await db.exec(
    `update private.live_control set controller_user_id=null where meeting_id='${m}'`,
  );
  await rpc(carlos, "take_live_control", [m]);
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

type Interruption = {
  pending: boolean;
  requestedByName: string | null;
  answer: string | null;
  secondsSinceRequest: number | null;
  canConfirm: boolean;
};
const state = async (u: string, m: string) =>
  (await rpc(u, "get_live_interruption", [m])) as Interruption;
const status = async (m: string) =>
  (
    await db.query<{ s: string; v: number }>(
      `select status s, version v from public.meeting_live_state where meeting_id='${m}'`,
    )
  ).rows[0];
async function ageRequest(m: string, seconds: number) {
  await db.exec(
    `update private.live_interruptions set requested_at=requested_at-interval '${seconds} seconds' where meeting_id='${m}' and status='pending'`,
  );
}

it("E15 T3: quien lidera y controla interrumpe en el momento y elige finalizar la actividad en curso", async () => {
  const { id: m } = await running();
  await rpc(ana, "request_live_interruption", [m]);
  expect((await state(ana, m)).pending).toBe(true);
  expect(
    await rpc(ana, "confirm_live_interruption", [m, "finish"]),
  ).toMatchObject({ ok: true });
  const after = await status(m);
  expect(after.s).toBe("interrupted");
  const ex = await db.query<{ ended: boolean; cut: boolean }>(
    `select actual_ended_at is not null ended, interrupted_at is not null cut from private.block_executions where meeting_id='${m}'`,
  );
  expect(ex.rows).toEqual([{ ended: true, cut: false }]);
  expect((await state(ana, m)).pending).toBe(false);
});

it("E15 T3: elegir «dejar interrumpida» conserva el inicio real y marca la actividad; las no comenzadas siguen sin ejecutar", async () => {
  const { id: m } = await running();
  await rpc(ana, "request_live_interruption", [m]);
  await rpc(ana, "confirm_live_interruption", [m, "interrupt"]);
  const ex = await db.query<{ started: boolean; ended: boolean; cut: boolean }>(
    `select actual_started_at is not null started, actual_ended_at is not null ended, interrupted_at is not null cut from private.block_executions where meeting_id='${m}'`,
  );
  expect(ex.rows).toEqual([{ started: true, ended: false, cut: true }]);
  // Nothing was deleted: the second activity has no execution yet.
  const blocks = await db.query<{ n: number }>(
    `select count(*)::int n from public.meeting_blocks b join public.meeting_live_state s on s.revision_id=b.revision_id where s.meeting_id='${m}' and b.kind<>'header'`,
  );
  expect(blocks.rows[0].n).toBe(2);
});

it("E15 T3: quien controla sin ser Administración ni Responsable de Programa no puede interrumpir ni confirmar", async () => {
  const { id: m } = await running();
  await carlosTakes(m);
  await expect(rpc(carlos, "request_live_interruption", [m])).rejects.toThrow(
    /Forbidden/,
  );
  await expect(
    rpc(carlos, "confirm_live_interruption", [m, "finish"]),
  ).rejects.toThrow(/Forbidden/);
  for (const u of [reader, scoped, null as unknown as string])
    await expect(rpc(u, "request_live_interruption", [m])).rejects.toThrow();
  expect((await status(m)).s).toBe("running");
});

it("E15 T3: con otra persona al control, hay que esperar su respuesta (o 2 minutos) y hasta confirmar el vivo continúa", async () => {
  const { id: m } = await running();
  await carlosTakes(m);
  await rpc(ana, "request_live_interruption", [m]);
  const before = await state(ana, m);
  expect(before).toMatchObject({
    pending: true,
    answer: null,
    canConfirm: false,
  });
  await expect(
    rpc(ana, "confirm_live_interruption", [m, "finish"]),
  ).rejects.toThrow(/answer/i);
  // The live keeps going: the controller can still advance.
  const snap = liveSnapshot.parse(await rpc(carlos, "get_live_snapshot", [m]));
  const next = await transition(snap, "next", carlos);
  expect(next.status).toBe("running");
  // Only whoever controls answers.
  await expect(
    rpc(maria, "answer_live_interruption", [m, "finish"]),
  ).rejects.toThrow(/Forbidden/);
  await rpc(carlos, "answer_live_interruption", [m, "interrupt"]);
  expect(await state(ana, m)).toMatchObject({
    answer: "interrupt",
    canConfirm: true,
  });
  // The confirmer applies the controller's answer.
  expect(await rpc(ana, "confirm_live_interruption", [m, null])).toMatchObject({
    ok: true,
  });
  expect((await status(m)).s).toBe("interrupted");
});

it("E15 T3: sin respuesta pasan 2 minutos y quien lidera puede confirmar; nadie interrumpido puede avanzar", async () => {
  const { id: m, s } = await running();
  await carlosTakes(m);
  await rpc(ana, "request_live_interruption", [m]);
  await ageRequest(m, 119);
  expect((await state(ana, m)).canConfirm).toBe(false);
  await ageRequest(m, 2);
  expect((await state(ana, m)).canConfirm).toBe(true);
  await rpc(ana, "confirm_live_interruption", [m, "interrupt"]);
  const frozen = liveSnapshot.parse(await rpc(ana, "get_live_snapshot", [m]));
  expect(frozen.status).toBe("interrupted");
  await expect(transition(frozen, "next", carlos)).rejects.toThrow(
    /not running/i,
  );
  void s;
});

it("E15 T3: cancelar antes de confirmar deja el vivo como estaba y no avisa a nadie; solo una solicitud a la vez", async () => {
  const { id: m } = await running();
  await db.exec(
    `insert into private.assignment_notice_state(assignment_id,user_id,org_id,meeting_id,visible,payload_json)
     values (gen_random_uuid(),'${pedro}','${org}','${m}',true,'{"title":"x","date":"2029-10-01"}'::jsonb)`,
  );
  await rpc(ana, "request_live_interruption", [m]);
  await expect(rpc(maria, "request_live_interruption", [m])).rejects.toThrow(
    /already/i,
  );
  await rpc(ana, "cancel_live_interruption", [m]);
  expect((await state(ana, m)).pending).toBe(false);
  expect((await status(m)).s).toBe("running");
  const notes = await db.query(
    `select 1 from public.assignment_notifications where meeting_id='${m}' and kind::text like 'live_%'`,
  );
  expect(notes.rows).toEqual([]);
  await expect(
    rpc(ana, "confirm_live_interruption", [m, "finish"]),
  ).rejects.toThrow();
});

it("E15 T3: al confirmar se avisa a las personas asignadas (no a quien confirma) y queda quién pidió y quién confirmó", async () => {
  const { id: m } = await running();
  await db.exec(
    `insert into private.assignment_notice_state(assignment_id,user_id,org_id,meeting_id,visible,payload_json)
     select gen_random_uuid(),u,'${org}','${m}',true,'{"title":"Reunión ficticia","date":"2029-10-01","role":"Voz"}'::jsonb
     from unnest(array['${pedro}','${ana}']::uuid[]) u`,
  );
  await rpc(ana, "request_live_interruption", [m]);
  await rpc(ana, "confirm_live_interruption", [m, "finish"]);
  const notes = await db.query<{ u: string; k: string }>(
    `select user_id::text u, kind::text k from public.assignment_notifications where meeting_id='${m}' and kind='live_interrupted'`,
  );
  expect(notes.rows).toEqual([{ u: pedro, k: "live_interrupted" }]);
  const row = await db.query<{ r: string; c: string; st: string }>(
    `select requested_by::text r, confirmed_by::text c, status st from private.live_interruptions where meeting_id='${m}'`,
  );
  expect(row.rows).toEqual([{ r: ana, c: ana, st: "confirmed" }]);
});

it("E15 T3: dos confirmaciones a la vez dejan una sola ganadora y las tablas no se leen directo", async () => {
  const { id: m } = await running();
  await rpc(ana, "request_live_interruption", [m]);
  expect(
    await rpc(ana, "confirm_live_interruption", [m, "finish"]),
  ).toMatchObject({ ok: true });
  await expect(
    rpc(maria, "confirm_live_interruption", [m, "finish"]),
  ).rejects.toThrow();
  const r = await db.query<{ rls: boolean; a: boolean; u: boolean }>(
    `select c.relrowsecurity rls,has_table_privilege('anon',c.oid,'select') a,has_table_privilege('authenticated',c.oid,'select') u from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname='live_interruptions'`,
  );
  expect(r.rows[0]).toEqual({ rls: true, a: false, u: false });
});

it("announces every interruption change on the meeting's private topic, and a failed send never undoes it", async () => {
  await db.exec(
    `create schema if not exists realtime;create table realtime.sent(payload jsonb,event text,topic text,is_private boolean);create or replace function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language sql as $$insert into realtime.sent values(payload,event,topic,private)$$;`,
  );
  const { id: m } = await running();
  const announced = async () =>
    (
      await db.query(
        "select payload,event,topic,is_private from realtime.sent where topic=$1 and payload->>'interruption'='true'",
        [`meeting-live:${m}`],
      )
    ).rows;
  await rpc(ana, "request_live_interruption", [m]);
  expect(await announced()).toEqual([
    {
      payload: { interruption: true },
      event: "live_control",
      topic: `meeting-live:${m}`,
      is_private: true,
    },
  ]);
  await rpc(ana, "confirm_live_interruption", [m, "finish"]);
  expect(await announced()).toHaveLength(2);

  await db.exec(
    `create or replace function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language plpgsql as $$begin raise exception 'realtime down';end$$;`,
  );
  const { id: other } = await running();
  await rpc(ana, "request_live_interruption", [other]);
  expect((await state(ana, other)).pending).toBe(true);
});
