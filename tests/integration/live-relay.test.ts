import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
// Etapa 10 de la V2: relevo del control del vivo (señal de vida, aviso de
// desconexión, toma manual con comparación, suplente opcional).
let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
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

it("tomar el control como hoy sigue funcionando (sin comparación)", async () => {
  const { id: m } = await running();
  expect((await relay(ana, m)).isMe).toBe(true);
  await rpc(maria, "take_live_control", [m]);
  const r = await relay(ana, m);
  expect(r.isMe).toBe(false);
  expect(r.controllerName).toBe("María");
  await expect(rpc(scoped, "take_live_control", [m])).rejects.toThrow(
    /Forbidden/,
  );
});

it("S1: la señal de vida solo la acepta quien controla", async () => {
  const { id: m } = await running();
  await silence(m, 20);
  const before = await relay(maria, m);
  expect(before.silentSeconds).toBeGreaterThanOrEqual(19);
  const after = await beat(ana, m);
  expect(after.isMe).toBe(true);
  expect(after.silentSeconds).toBeLessThan(3);
  // Pedro no controla: su señal no cuenta y se entera de quién controla.
  const other = await beat(pedro, m);
  expect(other.isMe).toBe(false);
  expect(other.controllerName).toBe("Ana");
  expect((await relay(maria, m)).silentSeconds).toBeLessThan(3);
  for (const u of [reader, scoped])
    await expect(beat(u, m)).rejects.toThrow(/Forbidden/);
  await expect(rpc(null, "live_heartbeat", [m])).rejects.toThrow();
});

it("S2: pasados 30 s sin señal hay aviso con nombre y segundos; antes no", async () => {
  const { id: m } = await running();
  await silence(m, 25);
  expect((await relay(maria, m)).lost).toBe(false);
  await silence(m, 15);
  const r = await relay(maria, m);
  expect(r.lost).toBe(true);
  expect(r.controllerName).toBe("Ana");
  expect(r.silentSeconds).toBeGreaterThanOrEqual(39);
  expect(JSON.stringify(r)).not.toContain(ana);
  // Quien solo lee la agenda también puede consultarlo (mismo alcance que el control).
  expect((await relay(reader, m)).lost).toBe(true);
  await expect(relay(scoped, m)).rejects.toThrow(/Forbidden/);
});

it("S4: regreso antes de los 30 s no genera aviso; después, si nadie tomó, el aviso se apaga", async () => {
  const { id: m } = await running();
  await silence(m, 20);
  await beat(ana, m);
  expect((await relay(maria, m)).lost).toBe(false);
  await silence(m, 45);
  expect((await relay(maria, m)).lost).toBe(true);
  const back = await beat(ana, m);
  expect(back.isMe).toBe(true);
  expect((await relay(maria, m)).lost).toBe(false);
});

it("S3/S4: dos personas que toman a la vez: gana la primera, la otra ve quién tomó", async () => {
  const { id: m, s } = await running();
  await silence(m, 40);
  const seen = (await relay(maria, m)).takenAt;
  const first = await claim(maria, m, seen);
  expect(first.ok).toBe(true);
  expect(first.control.isMe).toBe(true);
  const second = await claim(pedro, m, seen);
  expect(second.ok).toBe(false);
  expect(second.reason).toBe("already_taken");
  expect(second.control.controllerName).toBe("María");
  expect(second.control.isMe).toBe(false);
  // Quien controlaba ve «María tiene el control» y su señal ya no cuenta.
  const old = await beat(ana, m);
  expect(old.isMe).toBe(false);
  expect(old.controllerName).toBe("María");
  expect((await relay(ana, m)).lost).toBe(false);
  // Pantalla desactualizada de Ana: no puede operar.
  await expect(transition(s, "next", ana)).rejects.toThrow(
    /Another operator has control/,
  );
  // Puede volver a tomarlo si su acceso lo permite; la toma tiene su evento.
  const again = await claim(ana, m, (await relay(ana, m)).takenAt);
  expect(again.ok).toBe(true);
  const events = await db.query<{ n: number }>(
    `select count(*)::int n from private.live_control_events where meeting_id='${m}' and action='take'`,
  );
  expect(events.rows[0].n).toBe(2);
});

it("S3: la toma con comparación respeta la autorización de take_live_control", async () => {
  const { id: m } = await running();
  const seen = (await relay(ana, m)).takenAt;
  for (const u of [reader, scoped])
    await expect(claim(u, m, seen)).rejects.toThrow(/Forbidden/);
  await expect(claim(null as unknown as string, m, seen)).rejects.toThrow();
  const { id: ready } = { id: (await meeting()).meetingId };
  await expect(claim(maria, ready, null)).rejects.toThrow(/not running/);
  // Quien ya controla no cambia nada.
  expect((await claim(ana, m, seen)).ok).toBe(true);
});

it("S5: sin controlador tras soltar; con el controlador perdido Administración toma y cierra", async () => {
  const { id: m } = await running();
  await rpc(ana, "release_live_control", [m]);
  const r = await relay(maria, m);
  expect(r.hasController).toBe(false);
  expect(r.lost).toBe(false);
  expect(r.silentSeconds).toBeNull();
  const lost = await running();
  await silence(lost.id, 60);
  expect((await relay(admin, lost.id)).lost).toBe(true);
  await expect(transition(lost.s, "close", admin)).rejects.toThrow(
    /Another operator has control/,
  );
  await rpc(admin, "take_live_control", [lost.id]);
  const closed = await transition(lost.s, "close", admin);
  expect(closed.status).toBe("finished");
});

it("S6: el suplente se marca antes de empezar y solo destaca su aviso", async () => {
  const m = await meeting();
  await rpc(ana, "set_live_substitute", [m.meetingId, pedro]);
  const ready = liveSnapshot.parse(
    await rpc(ana, "get_live_snapshot", [m.meetingId]),
  );
  const s = await transition(ready, "start", ana);
  const id = s.meetingId;
  const forPedro = await relay(pedro, id);
  expect(forPedro.isSubstitute).toBe(true);
  expect(forPedro.substituteName).toBe("Pedro");
  expect((await relay(maria, id)).isSubstitute).toBe(false);
  // No recibe el control por sí solo, ni siquiera perdido el controlador.
  await silence(id, 60);
  const r = await relay(pedro, id);
  expect(r.lost).toBe(true);
  expect(r.isMe).toBe(false);
  expect(r.controllerName).toBe("Ana");
  // Ya empezado, no se puede cambiar; sin acceso al control, tampoco ser suplente.
  await expect(rpc(ana, "set_live_substitute", [id, maria])).rejects.toThrow(
    /already started/,
  );
  const next = await meeting();
  await expect(
    rpc(ana, "set_live_substitute", [next.meetingId, reader]),
  ).rejects.toThrow(/Invalid substitute/);
  await expect(
    rpc(scoped, "set_live_substitute", [next.meetingId, maria]),
  ).rejects.toThrow(/Forbidden/);
  // Se puede quitar.
  await rpc(ana, "set_live_substitute", [next.meetingId, null]);
});

it("T4-b: los candidatos a suplente son exactamente quienes acepta set_live_substitute (VIVO-1)", async () => {
  const m = await meeting();
  const rows = (await rpc(ana, "live_substitute_candidates", [
    m.meetingId,
  ])) as { userId: string }[];
  const offered = rows.map((r) => r.userId).sort();
  const accepted: string[] = [];
  for (const who of [admin, ana, maria, pedro, reader, scoped]) {
    try {
      await rpc(ana, "set_live_substitute", [m.meetingId, who]);
      accepted.push(who);
    } catch {
      /* Invalid substitute */
    }
  }
  await rpc(ana, "set_live_substitute", [m.meetingId, null]);
  expect(offered.length).toBeGreaterThan(0);
  expect(offered).toEqual(accepted.sort());
  // Misma puerta que set_live_substitute: sin acceso de conducción, Forbidden.
  await expect(
    rpc(scoped, "live_substitute_candidates", [m.meetingId]),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    rpc(null, "live_substitute_candidates", [m.meetingId]),
  ).rejects.toThrow();
  // Ya empezado no se puede cambiar el suplente: la lista queda vacía.
  const ready = liveSnapshot.parse(
    await rpc(ana, "get_live_snapshot", [m.meetingId]),
  );
  await transition(ready, "start", ana);
  expect(await rpc(ana, "live_substitute_candidates", [m.meetingId])).toEqual(
    [],
  );
});

it("un vivo sin controlador se toma libremente aunque la pantalla esté desactualizada", async () => {
  const { id: m } = await running();
  const stale = (await relay(maria, m)).takenAt;
  await rpc(ana, "release_live_control", [m]);
  const taken = await claim(maria, m, stale);
  expect(taken.ok).toBe(true);
  expect(taken.control.controllerName).toBe("María");
});

async function withSubstitute() {
  const m = await meeting();
  await rpc(ana, "set_live_substitute", [m.meetingId, pedro]);
  const ready = liveSnapshot.parse(
    await rpc(ana, "get_live_snapshot", [m.meetingId]),
  );
  const s = await transition(ready, "start", ana);
  return s.meetingId;
}

it("E15 T1: a los 30 s el suplente recibe el ofrecimiento y lo acepta con un toque; nadie más puede tomar hasta los 60 s", async () => {
  const id = await withSubstitute();
  await silence(id, 20);
  expect((await relay(pedro, id)).offerActive).toBe(false);
  expect(await rpc(pedro, "accept_live_offer", [id])).toMatchObject({
    ok: false,
    reason: "no_offer",
  });
  await silence(id, 25);
  const forPedro = await relay(pedro, id);
  expect(forPedro.offerActive).toBe(true);
  expect(forPedro.offerSecondsLeft).toBeLessThanOrEqual(15);
  const seen = forPedro.takenAt;
  // Someone else authorized cannot take it during the exclusive window.
  const blocked = await claim(maria, id, seen);
  expect(blocked.ok).toBe(false);
  expect(blocked.reason).toBe("offered_to_substitute");
  expect((await relay(ana, id)).controllerName).toBe("Ana");
  // The substitute accepts: single winner, the controller is now Pedro.
  expect(await rpc(pedro, "accept_live_offer", [id])).toMatchObject({
    ok: true,
  });
  const after = await relay(pedro, id);
  expect(after.isMe).toBe(true);
  expect(after.offerActive).toBe(false);
});

it("E15 T1: vencida la ventana (60 s) cualquier autorizado toma, y el suplente ya no tiene oferta", async () => {
  const id = await withSubstitute();
  await silence(id, 70);
  const r = await relay(maria, id);
  expect(r.lost).toBe(true);
  expect(r.offerActive).toBe(false);
  expect(await rpc(pedro, "accept_live_offer", [id])).toMatchObject({
    ok: false,
    reason: "no_offer",
  });
  expect((await claim(maria, id, r.takenAt)).ok).toBe(true);
});

it("E15 T1: solo el suplente acepta; sin suplente todo queda como en la etapa 10", async () => {
  const id = await withSubstitute();
  await silence(id, 40);
  await expect(rpc(maria, "accept_live_offer", [id])).rejects.toThrow(
    /Forbidden/,
  );
  await expect(rpc(scoped, "accept_live_offer", [id])).rejects.toThrow(
    /Forbidden/,
  );
  await expect(rpc(null, "accept_live_offer", [id])).rejects.toThrow();
  const plain = await running();
  await silence(plain.id, 40);
  const r = await relay(maria, plain.id);
  expect(r.offerActive).toBe(false);
  expect(r.offerSecondsLeft).toBeNull();
  expect((await claim(maria, plain.id, r.takenAt)).ok).toBe(true);
});

it("E15 T1: un vivo terminado no ofrece nada, y take_live_control directo sigue funcionando como en la etapa 10", async () => {
  const id = await withSubstitute();
  await silence(id, 40);
  // The exclusive window is on the compare-and-swap take; the direct take is
  // not touched (S10), so another authorized person can still use it.
  await rpc(maria, "take_live_control", [id]);
  expect((await relay(maria, id)).isMe).toBe(true);
  await silence(id, 40);
  expect((await relay(ana, id)).offerActive).toBe(true);
  const snap = liveSnapshot.parse(await rpc(maria, "get_live_snapshot", [id]));
  await transition(snap, "close", maria);
  expect((await relay(ana, id)).offerActive).toBe(false);
  expect(await rpc(pedro, "accept_live_offer", [id])).toMatchObject({
    ok: false,
    reason: "no_offer",
  });
});

it("E15 T2: cerrar con una actividad en curso la termina con el cierre, queda marcada, registra quién cerró y avisa a las personas asignadas", async () => {
  const { id: m, s } = await running();
  // Pedro and María are assigned (visible notice state); Ana (who closes) too.
  await db.exec(
    `insert into private.assignment_notice_state(assignment_id,user_id,org_id,meeting_id,visible,payload_json)
     select gen_random_uuid(),u,'${org}','${m}',true,'{"title":"Reunión de relevo ficticia","date":"2029-10-01","time":"10:00","team":"Música","role":"Voz"}'::jsonb
     from unnest(array['${pedro}','${pedro}','${maria}','${ana}']::uuid[]) u;
     insert into private.assignment_notice_state(assignment_id,user_id,org_id,meeting_id,visible,payload_json)
     values (gen_random_uuid(),'${reader}','${org}','${m}',false,'{"title":"x","date":"2029-10-01"}'::jsonb)`,
  );
  const closed = await transition(s, "close", ana);
  expect(closed.status).toBe("finished");
  const marks = await db.query<{ n: number }>(
    `select count(*)::int n from private.block_executions where meeting_id='${m}' and ended_by_close and actual_ended_at is not null and actual_started_at<actual_ended_at`,
  );
  expect(marks.rows[0].n).toBe(1);
  const notes = await db.query<{ u: string; p: Record<string, string> }>(
    `select user_id::text u, payload_json p from public.assignment_notifications where meeting_id='${m}' and kind='meeting_closed' order by user_id`,
  );
  expect(notes.rows.map((r) => r.u).sort()).toEqual([maria, pedro].sort());
  expect(notes.rows[0].p).toMatchObject({ person: "Ana", activity: "Primera" });
  expect(notes.rows[0].p.role).toBeUndefined();
  // One notice per person (Pedro has two assignments); not to the closer nor to
  // someone whose assignment is no longer visible.
  expect(notes.rows).toHaveLength(2);
  await expect(
    rpc(maria, "timing_report", [org, "2029-09-01", "2029-11-01"]),
  ).rejects.toThrow(/Forbidden/);
  const grants = await db.query<{ a: boolean; u: boolean }>(
    `select has_function_privilege('anon','private.live_close_record()','execute') a, has_function_privilege('authenticated','private.live_close_record()','execute') u`,
  );
  expect(grants.rows[0]).toEqual({ a: false, u: false });
  const report = (await rpc(admin, "timing_report", [
    org,
    "2029-09-01",
    "2029-11-01",
  ])) as {
    meetingId: string;
    closedBy: string | null;
    blocks: { name: string; endedByClose: boolean }[];
  }[];
  const row = report.find((r) => r.meetingId === m)!;
  expect(row.closedBy).toBe("Ana");
  expect(row.blocks.filter((b) => b.endedByClose).map((b) => b.name)).toEqual([
    "Primera",
  ]);
});

it("E15 T2: cerrar sin actividad en curso no marca nada y no repite avisos al cerrar de nuevo", async () => {
  const { id: m, s } = await running();
  const second = await transition(s, "next", ana);
  const idle = await transition(second, "finish_block", ana);
  expect(idle.status).toBe("running");
  const snap = liveSnapshot.parse(await rpc(ana, "get_live_snapshot", [m]));
  const closed = await transition(snap, "close", ana);
  expect(closed.status).toBe("finished");
  const marks = await db.query<{ n: number }>(
    `select count(*)::int n from private.block_executions where meeting_id='${m}' and ended_by_close`,
  );
  expect(marks.rows[0].n).toBe(0);
  const dup = await db.query<{ n: number }>(
    `select count(*)::int n from public.assignment_notifications where meeting_id='${m}' and kind='meeting_closed'`,
  );
  expect(dup.rows[0].n).toBe(0);
});

it("anon no ejecuta nada y las tablas nuevas no se leen directo", async () => {
  const { id: m } = await running();
  for (const [name, args] of [
    ["get_live_relay", [m]],
    ["live_heartbeat", [m]],
    ["claim_live_control", [m, null]],
    ["set_live_substitute", [m, null]],
  ] as const)
    await expect(rpc(null, name, [...args])).rejects.toThrow();
  const r = await db.query<{ t: string; rls: boolean; a: boolean; u: boolean }>(
    `select c.relname t,c.relrowsecurity rls,has_table_privilege('anon',c.oid,'select') a,has_table_privilege('authenticated',c.oid,'select') u from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relname in ('live_heartbeat','live_substitute')`,
  );
  expect(r.rows).toHaveLength(2);
  for (const row of r.rows) {
    expect(row.rls).toBe(true);
    expect(row.a || row.u).toBe(false);
  }
  const json = JSON.stringify(await relay(maria, m));
  expect(json).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-4/);
});
