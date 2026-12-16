import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
// get_live_state: una sola lectura que devuelve lo mismo que las siete
// llamadas que hacía la pantalla en vivo, con las mismas condiciones.
let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001",
  admin = id(1),
  ana = id(2),
  reader = id(3),
  carlos = id(4);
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
type State = {
  snapshot: Record<string, unknown>;
  interruption: unknown;
  pendingChanges: unknown;
  resumeOptions: unknown;
  relay: unknown;
  control: unknown;
  canTake: boolean | null;
};
const state = async (u: string, m: string) =>
  (await rpc(u, "get_live_state", [m])) as State;
// Campos que dependen del instante de la lectura: dos lecturas seguidas no
// pueden compararse en ellos.
const TIMING = new Set(["serverNow", "silentSeconds", "offerSecondsLeft"]);
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !TIMING.has(key))
        .map(([key, v]) => [key, stable(v)]),
    );
  return value;
}
async function meeting() {
  const meta = {
    title: "Reunión de lectura única ficticia",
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
  await transition(ready, "start", ana);
  return m.meetingId;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  const all = [admin, ana, reader, carlos];
  await db.exec(
    `insert into auth.users(id,email) values ${all.map((u, i) => `('${u}','state-${i}@example.invalid')`).join(",")};
update public.profiles set approved_at=now();
update public.profiles set display_name='Ana' where user_id='${ana}';
update public.profiles set display_name='Carlos' where user_id='${carlos}';
insert into public.memberships(org_id,user_id,status) values ${all.map((u) => `('${org}','${u}','approved')`).join(",")};
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null),
 ${[ana, carlos].map((u) => `('${org}','${u}','operate_live',null)`).join(",")};
select private.ensure_base_teams('${org}');
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}','${carlos}',id,'collaborator' from public.teams where org_id='${org}' and area_key='program';
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}','${ana}',id,'responsible' from public.teams where org_id='${org}' and area_key='program'`,
  );
}, 120000);
afterAll(async () => db.close());

it("antes de empezar: el mismo snapshot, relevo y «puedo tomar el control»; nada de lo que solo existe en vivo", async () => {
  const m = (await meeting()).meetingId;
  const got = await state(ana, m);
  expect(stable(got.snapshot)).toEqual(
    stable(await rpc(ana, "get_live_snapshot", [m])),
  );
  expect(got.snapshot.status).toBe("ready");
  expect(stable(got.relay)).toEqual(
    stable(await rpc(ana, "get_live_relay", [m])),
  );
  expect(got.control).toBeNull();
  expect(got.canTake).toBe(await rpc(ana, "live_can_take_control", [m]));
  expect(got.interruption).toBeNull();
  expect(got.pendingChanges).toBeNull();
  expect(got.resumeOptions).toBeNull();
});

it("en vivo: suma el pedido de interrupción y los cambios pendientes de quien opera", async () => {
  const m = await running();
  const got = await state(ana, m);
  expect(got.snapshot.status).toBe("running");
  expect(stable(got.interruption)).toEqual(
    stable(await rpc(ana, "get_live_interruption", [m])),
  );
  expect(stable(got.pendingChanges)).toEqual(
    stable(await rpc(ana, "get_live_pending_changes", [m])),
  );
  expect(got.canTake).toBe(await rpc(ana, "live_can_take_control", [m]));
  expect(got.resumeOptions).toBeNull();
});

it("interrumpida: las opciones para reanudar llegan solo a quien conduce", async () => {
  const m = await running();
  await rpc(ana, "request_live_interruption", [m]);
  await rpc(ana, "confirm_live_interruption", [m, "interrupt"]);
  const lead = await state(ana, m);
  expect(lead.snapshot.status).toBe("interrupted");
  expect(stable(lead.resumeOptions)).toEqual(
    stable(await rpc(ana, "get_live_resume_options", [m])),
  );
  const operator = await state(carlos, m);
  expect(operator.snapshot.canLead).toBe(false);
  expect(operator.resumeOptions).toBeNull();
});

it("sin permiso falla igual que el snapshot y anon no la puede ejecutar", async () => {
  const m = (await meeting()).meetingId;
  // Una cuenta sin membresía en la organización.
  const outsider = id(9);
  const snapshotError = await rpc(outsider, "get_live_snapshot", [m]).then(
    () => null,
    (error: Error) => error.message,
  );
  expect(snapshotError).not.toBeNull();
  await expect(state(outsider, m)).rejects.toThrow(snapshotError!);
  // Quien solo ve la agenda lee el snapshot; get_live_state le responde igual.
  const agenda = await state(reader, m);
  expect(stable(agenda.snapshot)).toEqual(
    stable(await rpc(reader, "get_live_snapshot", [m])),
  );
  await expect(rpc(null, "get_live_state", [m])).rejects.toThrow(
    /permission denied/i,
  );
});
