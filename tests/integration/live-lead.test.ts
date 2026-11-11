import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";

// Slice 7 (S8): hand over the live to the Responsable or Colabora de Programa
// or Admin; only the Responsable de Programa or Admin start and close.
const id = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001";
const [admin, resp, collab, musicCollab, loose, member] = [
  id(1),
  id(2),
  id(3),
  id(4),
  id(5),
  id(6),
];
const START_ONLY = /Only the Responsable or Admin can start or close/;
let db: PGlite;
let programTeam = "";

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
const key = (n: number) =>
  `b0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function meeting() {
  const meta = {
    title: "Reunión del vivo",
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
      ["Bienvenida", "Alabanza", "Cierre"].map((t, i) => ({
        ...emptyBlock(t),
        clientKey: key(i + 1),
        durationSeconds: 300,
      })),
    ]),
  );
}
const snap = async (u: string, meetingId: string) =>
  liveSnapshot.parse(await rpc(u, "get_live_snapshot", [meetingId]));
async function go(s: LiveSnapshot, command: string, user: string) {
  return liveSnapshot.parse(
    await rpc(user, "transition_live", [
      s.meetingId,
      s.version,
      crypto.randomUUID(),
      command,
    ]),
  );
}
async function started(by = resp) {
  const m = await meeting();
  const s = await go(await snap(by, m.meetingId), "start", by);
  return { m, s };
}
const handOver = (u: string, meetingId: string, to: string) =>
  rpc(u, "hand_over_live_control", [meetingId, to]);
const take = (u: string, meetingId: string) =>
  rpc(u, "take_live_control", [meetingId]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  const users = [admin, resp, collab, musicCollab, loose, member];
  await db.exec(`insert into auth.users(id,email) values ${users.map((u, i) => `('${u}','lead-${i}@example.invalid')`).join(",")};
update public.profiles set approved_at=now() where user_id in (${users.map((u) => `'${u}'`).join(",")});
insert into public.memberships(org_id,user_id,status) values ${users.map((u) => `('${org}','${u}','approved')`).join(",")};
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values ('${org}','${admin}','administer',null),('${org}','${loose}','operate_live',null);
select private.ensure_base_teams('${org}');`);
  const team = async (area: string) =>
    (
      await db.query<{ id: string }>(
        `select id from public.teams where org_id='${org}' and area_key='${area}'`,
      )
    ).rows[0].id;
  const [program, music] = [await team("program"), await team("music")];
  const level = (user: string, t: string, l: string) =>
    rpc(admin, "save_member_access", [
      org,
      user,
      null,
      null,
      JSON.stringify([{ team: t, level: l }]),
    ]);
  await level(resp, program, "responsible");
  await level(collab, program, "collaborator");
  await level(musicCollab, music, "collaborator");
  await rpc(resp, "set_member_faculty", [
    org,
    program,
    collab,
    "operate_live",
    true,
  ]);
  programTeam = program;
});
afterAll(async () => db.close());

describe("start and close are for the Responsable de Programa or Admin", () => {
  it("the Responsable and Admin start and close", async () => {
    const { s } = await started(resp);
    const done = await go(s, "close", resp);
    expect(done.status).toBe("finished");
    const other = await meeting();
    const run = await go(await snap(admin, other.meetingId), "start", admin);
    expect((await go(run, "close", admin)).status).toBe("finished");
  });
  it("a Colabora with the faculty, a loose operate_live and another area cannot start", async () => {
    const m = await meeting();
    const ready = await snap(admin, m.meetingId);
    for (const who of [collab, loose])
      await expect(go(ready, "start", who)).rejects.toThrow(START_ONLY);
    // No faculty in Música: no operate_live at all, so Forbidden comes first.
    await expect(go(ready, "start", musicCollab)).rejects.toThrow(/Forbidden/);
  });
  it("a Colabora operates intermediate steps once handed control, but cannot close", async () => {
    const { m, s } = await started(resp);
    await handOver(resp, m.meetingId, collab);
    const next = await go(s, "next", collab);
    expect(next.status).toBe("running");
    const done = await go(next, "finish_block", collab);
    await expect(go(done, "close", collab)).rejects.toThrow(START_ONLY);
    await take(resp, m.meetingId);
    expect((await go(done, "close", resp)).status).toBe("finished");
  });
  it("a person without any operate_live is still Forbidden", async () => {
    const { s } = await started(resp);
    await expect(go(s, "next", member)).rejects.toThrow(/Forbidden/);
    await expect(go(s, "close", member)).rejects.toThrow(/Forbidden/);
  });
  it("the snapshot tells the console who can start and close", async () => {
    const m = await meeting();
    expect((await snap(resp, m.meetingId)).canLead).toBe(true);
    expect((await snap(admin, m.meetingId)).canLead).toBe(true);
    expect((await snap(collab, m.meetingId)).canLead).toBe(false);
    expect((await snap(loose, m.meetingId)).canLead).toBe(false);
  });
});

describe("handing over and taking control", () => {
  it("hands over to a Responsable, a Colabora with the faculty and Admin", async () => {
    const { m } = await started(resp);
    await handOver(resp, m.meetingId, collab);
    expect(
      (
        (await rpc(collab, "get_live_control", [m.meetingId])) as {
          isMe: boolean;
        }
      ).isMe,
    ).toBe(true);
    await handOver(collab, m.meetingId, admin);
    await handOver(admin, m.meetingId, resp);
    expect(
      (
        (await rpc(resp, "get_live_control", [m.meetingId])) as {
          isMe: boolean;
        }
      ).isMe,
    ).toBe(true);
  });
  it("rejects a plain member, a loose grant and a Colabora of another area", async () => {
    const { m } = await started(resp);
    for (const to of [member, loose, musicCollab])
      await expect(handOver(resp, m.meetingId, to)).rejects.toThrow(
        /Invalid recipient/,
      );
  });
  it("with the faculty off a Colabora is no longer a recipient nor can take", async () => {
    const { m } = await started(resp);
    await rpc(resp, "set_member_faculty", [
      org,
      programTeam,
      collab,
      "operate_live",
      false,
    ]);
    try {
      await expect(handOver(resp, m.meetingId, collab)).rejects.toThrow(
        /Invalid recipient/,
      );
      await expect(take(collab, m.meetingId)).rejects.toThrow(/Forbidden/);
    } finally {
      await rpc(resp, "set_member_faculty", [
        org,
        programTeam,
        collab,
        "operate_live",
        true,
      ]);
    }
  });
  it("lists Responsable, Colabora with the faculty and Admin as candidates", async () => {
    const { m } = await started(resp);
    const rows = (await rpc(resp, "live_control_candidates", [
      m.meetingId,
    ])) as { userId: string }[];
    expect(rows.map((r) => r.userId).sort()).toEqual(
      [admin, collab, resp].sort(),
    );
  });
  it("take requires operate_live and being Programa or Admin", async () => {
    const { m } = await started(resp);
    await take(collab, m.meetingId);
    await take(admin, m.meetingId);
    for (const who of [loose, musicCollab, member])
      await expect(take(who, m.meetingId)).rejects.toThrow(/Forbidden/);
  });
});
