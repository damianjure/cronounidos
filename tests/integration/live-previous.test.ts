import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
import { migratedDb } from "./support/migrated-db";

// «Volver a «…»»: undoes the last advance of the live. Fictitious data.
let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001",
  admin = id(1),
  ana = id(2),
  maria = id(3),
  reader = id(4);

async function rpc(user: string, name: string, args: unknown[]) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${user}',false)`,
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
const part = (n: number, title: string, durationSeconds: number) => ({
  clientKey: `a2000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  title,
  personId: null,
  durationSeconds,
  note: "",
  areaNotes: {},
});
async function running(parts = false) {
  const meta = {
    title: "Reunión ficticia",
    date: "2029-10-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const draft = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, meta, null]),
  );
  await rpc(admin, "publish_editor_snapshot", [
    draft.meetingId,
    draft.version,
    meta,
    [
      { ...emptyBlock("Bienvenida"), durationSeconds: 600 },
      {
        ...emptyBlock("Ofrenda"),
        durationSeconds: 300,
        ...(parts
          ? { parts: [part(1, "Oración", 100), part(2, "Colecta", 200)] }
          : {}),
      },
      { ...emptyBlock("Mensaje"), durationSeconds: 1200 },
    ],
  ]);
  return go(await read(draft.meetingId), "start");
}
const read = async (meeting: string, user = ana) =>
  liveSnapshot.parse(await rpc(user, "get_live_snapshot", [meeting]));
const go = async (
  s: Pick<LiveSnapshot, "meetingId" | "version">,
  command: string,
  user = ana,
  request: string = crypto.randomUUID(),
) =>
  liveSnapshot.parse(
    await rpc(user, "transition_live", [
      s.meetingId,
      s.version,
      request,
      command,
    ]),
  );
const states = (s: LiveSnapshot) => s.blocks.map((b) => b.status);

beforeAll(async () => {
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  const all = [admin, ana, maria, reader];
  await db.exec(
    `insert into auth.users(id,email) values ${all.map((u, i) => `('${u}','back-${i}@example.invalid')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${all.map((u) => `('${org}','${u}','approved')`).join(",")};
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null),('${org}','${ana}','operate_live',null),('${org}','${maria}','operate_live',null);
select private.ensure_base_teams('${org}');
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}',u,id,'responsible' from unnest(array['${ana}','${maria}']::uuid[]) u, public.teams where org_id='${org}' and area_key='program'`,
  );
}, 120_000);
afterAll(() => db.close());

describe("going back one activity", () => {
  it("offers nothing on the first activity and refuses the command", async () => {
    const s = await running();
    expect(s.previousStep).toBeNull();
    await expect(go(s, "previous")).rejects.toThrow(/No previous activity/);
  });

  it("reopens the one before with its own start and leaves the wrong one pending", async () => {
    const first = await running();
    const second = await go(first, "next");
    expect(second.previousStep).toEqual({ name: "Bienvenida" });
    const back = await go(second, "previous");
    expect(back.version).toBe(second.version + 1);
    expect(back.activeBlockId).toBe(first.activeBlockId);
    expect(states(back)).toEqual(["running", "pending", "pending"]);
    expect(back.blocks[0].actualStart).toBe(first.blocks[0].actualStart);
    expect(back.blocks[0].actualEnd).toBeNull();
    expect(back.blocks[1].actualStart).toBeNull();
    expect(back.previousStep).toBeNull();
    // And it moves on again as if nothing had happened.
    const again = await go(back, "next");
    expect(states(again)).toEqual(["finished", "running", "pending"]);
  });

  it("steps back one at a time", async () => {
    let s = await running();
    s = await go(s, "next");
    s = await go(s, "next");
    expect(s.previousStep).toEqual({ name: "Ofrenda" });
    s = await go(s, "previous");
    expect(s.previousStep).toEqual({ name: "Bienvenida" });
    s = await go(s, "previous");
    expect(states(s)).toEqual(["running", "pending", "pending"]);
  });

  it("undoes «Finalizar actividad sin avanzar» and the end of the last one", async () => {
    let s = await running();
    s = await go(s, "finish_block");
    expect(s.activeBlockId).toBeNull();
    expect(s.previousStep).toEqual({ name: "Bienvenida" });
    s = await go(s, "previous");
    expect(states(s)).toEqual(["running", "pending", "pending"]);
    for (let i = 0; i < 3; i++) s = await go(s, "next");
    expect(states(s)).toEqual(["finished", "finished", "finished"]);
    expect(s.previousStep).toEqual({ name: "Mensaje" });
    s = await go(s, "previous");
    expect(states(s)).toEqual(["finished", "finished", "running"]);
    expect(s.activeBlockId).toBe(s.blocks[2].id);
  });

  it("goes back a part first, then the activity, and reopens the last part", async () => {
    let s = await running(true);
    s = await go(s, "next");
    expect(s.previousStep).toEqual({ name: "Bienvenida" });
    s = await go(s, "next_part");
    expect(s.previousStep).toEqual({ name: "Oración" });
    s = await go(s, "previous");
    expect(s.activeBlockId).toBe(s.blocks[1].id);
    expect(s.activePartId).toBe(s.blocks[1].parts[0].id);
    expect(s.blocks[1].parts.map((p) => p.status)).toEqual([
      "running",
      "pending",
    ]);
    s = await go(s, "next_part");
    s = await go(s, "next_part");
    expect(s.activeBlockId).toBe(s.blocks[2].id);
    s = await go(s, "previous");
    expect(s.activeBlockId).toBe(s.blocks[1].id);
    expect(s.activePartId).toBe(s.blocks[1].parts[1].id);
    expect(s.blocks[1].parts.map((p) => p.status)).toEqual([
      "finished",
      "running",
    ]);
  });

  it("leaves an activity with parts from its first part, and opens it again whole", async () => {
    let s = await running(true);
    s = await go(s, "next");
    s = await go(s, "previous");
    expect(states(s)).toEqual(["running", "pending", "pending"]);
    expect(s.activePartId).toBeNull();
    expect(s.blocks[1].parts.map((p) => p.status)).toEqual([
      "pending",
      "pending",
    ]);
    s = await go(s, "next");
    expect(s.blocks[1].parts.map((p) => p.status)).toEqual([
      "running",
      "pending",
    ]);
  });

  it("stays in the activity when applied changes took away the running part", async () => {
    let s = await running(true);
    s = await go(s, "next");
    s = await go(s, "next_part");
    // What apply_live_changes leaves when the running part is no longer there.
    await db.exec(`
      delete from private.part_executions where meeting_id='${s.meetingId}' and part_id='${s.activePartId}';
      update public.meeting_live_state set active_part_id=null where meeting_id='${s.meetingId}';`);
    s = await go(s, "previous");
    expect(s.activeBlockId).toBe(s.blocks[1].id);
    expect(s.activePartId).toBe(s.blocks[1].parts[0].id);
    expect(states(s)).toEqual(["finished", "running", "pending"]);
  });

  it("is only for who holds the control, and only while it runs", async () => {
    const second = await go(await running(), "next");
    await expect(go(second, "previous", maria)).rejects.toThrow(
      /Another operator has control/,
    );
    await expect(go(second, "previous", reader)).rejects.toThrow(/Forbidden/);
    // Released: nobody holds it, so nobody goes back without taking it first.
    await db.exec(
      `update private.live_control set controller_user_id=null where meeting_id='${second.meetingId}'`,
    );
    await expect(go(second, "previous")).rejects.toThrow(
      /Another operator has control/,
    );
    await db.exec(
      `update private.live_control set controller_user_id='${ana}' where meeting_id='${second.meetingId}'`,
    );
    const closed = await go(second, "close");
    expect(closed.previousStep).toBeNull();
    await expect(go(closed, "previous")).rejects.toThrow(/not running/);
  });

  it("does not step back twice on a retry, and a stale screen conflicts", async () => {
    const third = await go(await go(await running(), "next"), "next");
    const request = crypto.randomUUID();
    const back = await go(third, "previous", ana, request);
    const retry = await go(third, "previous", ana, request);
    expect(retry.version).toBe(back.version);
    expect(retry.activeBlockId).toBe(back.activeBlockId);
    await expect(go(third, "previous")).rejects.toThrow(/conflict/);
  });

  it("does not cross an interruption: the pause would count as its time", async () => {
    const second = await go(await running(), "next");
    await rpc(ana, "request_live_interruption", [second.meetingId]);
    await rpc(ana, "confirm_live_interruption", [second.meetingId, "finish"]);
    expect((await read(second.meetingId)).previousStep).toBeNull();
    const pending = (await read(second.meetingId)).blocks[2].id;
    await rpc(ana, "resume_live", [second.meetingId, pending, null]);
    const resumed = await read(second.meetingId);
    expect(resumed.activeBlockId).toBe(pending);
    expect(resumed.previousStep).toBeNull();
    await expect(go(resumed, "previous")).rejects.toThrow(
      /No previous activity/,
    );
    // What finishes after resuming can be reopened as usual.
    const done = await go(resumed, "next");
    expect(done.previousStep).toEqual({ name: "Mensaje" });
  });

  it("only tells who operates what can be undone", async () => {
    const second = await go(await running(), "next");
    expect((await read(second.meetingId, reader)).previousStep).toBeNull();
  });
});
