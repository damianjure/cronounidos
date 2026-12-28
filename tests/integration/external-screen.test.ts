import { createHash } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  emptyBlock,
  freeBlock,
  headerBlock,
  snapshotSchema,
  type EditorBlock,
} from "@/lib/editor/model";
import { externalScreen, screenPayload } from "@/lib/external-screen/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
import { createDb } from "./support/e20-db";

// Read-only view for an external screen (ProDeck, 28/12/2026): one key per
// church, the published program and the live activity. Fictitious data only.
const id = (n: number) =>
  `5c4ee000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100);
const otherOrg = id(101);
const admin = id(1);
const coordinator = id(2); // Responsable of Programa: may run the live
const member = id(3);
const otherAdmin = id(4);
const program = id(200);
const song = id(500);

let db: PGlite;
// A zone where it is around noon now, so «today» never flips mid-run.
let zone: string;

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
    await db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}
const createKey = async (user = admin, church = org) =>
  (await rpc(user, "regenerate_screen_key", [church])) as {
    token: string;
    version: number;
  };
async function raw(token: string) {
  await db.exec("set role service_role");
  try {
    const r = await db.query<{ r: unknown }>(
      "select public.external_screen($1) r",
      [token],
    );
    return r.rows[0].r;
  } finally {
    await db.exec("reset role");
  }
}
/** What ProDeck receives; null when the key opens nothing. */
async function read(token: string) {
  const parsed = externalScreen.parse(await raw(token));
  return parsed.found ? screenPayload(parsed) : null;
}
const day = async (offset: number) =>
  (
    await db.query<{ d: string }>(
      `select ((now() at time zone '${zone}')::date + ${offset})::text d`,
    )
  ).rows[0].d;
const meta = async (title: string, offset: number, time: string) => ({
  title,
  date: await day(offset),
  startLocalTime: time,
  timezone: zone,
  meetingTypeId: null,
  seriesId: null,
});
const plan = (): EditorBlock[] => [
  { ...headerBlock("Culto") },
  { ...emptyBlock("Alabanza"), durationSeconds: 1200 },
  { ...freeBlock(), durationSeconds: 60 },
  { ...emptyBlock("Ofrenda"), durationSeconds: 300, visibility: "internal" },
];
async function draft(
  title = "Domingo ficticio",
  offset = 0,
  time = "20:00",
  user = admin,
  church = org,
) {
  return snapshotSchema.parse(
    await rpc(user, "create_editor_meeting", [
      church,
      await meta(title, offset, time),
      null,
    ]),
  );
}
async function published(
  title = "Domingo ficticio",
  offset = 0,
  time = "20:00",
  blocks = plan(),
  user = admin,
  church = org,
) {
  const s = await draft(title, offset, time, user, church);
  return snapshotSchema.parse(
    await rpc(user, "publish_editor_snapshot", [
      s.meetingId,
      s.version,
      await meta(title, offset, time),
      blocks,
    ]),
  );
}
const snapshot = async (m: string) =>
  liveSnapshot.parse(await rpc(coordinator, "get_live_snapshot", [m]));
const step = async (s: LiveSnapshot, command: string) =>
  liveSnapshot.parse(
    await rpc(coordinator, "transition_live", [
      s.meetingId,
      s.version,
      crypto.randomUUID(),
      command,
    ]),
  );
const start = async (m: string) => step(await snapshot(m), "start");

beforeAll(async () => {
  db = await createDb(
    undefined,
    "create role service_role nologin;create role supabase_realtime_admin nologin;",
  );
  const offset = 12 - new Date().getUTCHours();
  zone =
    offset === 0
      ? "Etc/GMT"
      : `Etc/GMT${offset > 0 ? "-" : "+"}${Math.abs(offset)}`;
  await db.exec(`
insert into public.organizations(id,name,slug,timezone) values('${org}','Iglesia Ficticia','es-a','${zone}'),('${otherOrg}','Otra Ficticia','es-b','${zone}');
insert into auth.users(id) values ${[admin, coordinator, member, otherAdmin].map((u) => `('${u}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values('${org}','${admin}','approved'),('${org}','${coordinator}','approved'),('${org}','${member}','approved'),('${otherOrg}','${otherAdmin}','approved');
insert into public.teams(id,org_id,name,area_key) values('${program}','${org}','Programa','program');
insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${admin}','administer'),('${otherOrg}','${otherAdmin}','administer'),('${org}','${coordinator}','operate_live'),('${org}','${member}','read_agenda');
insert into public.area_roles(org_id,team_id,user_id,level) values('${org}','${program}','${coordinator}','responsible');
insert into public.songs(id,org_id,title,artist) values('${song}','${org}','Canción ficticia','Banda ficticia');
`);
}, 180_000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec(
    `truncate public.meetings cascade;delete from private.external_screen_keys;update public.organizations set timezone='${zone}'`,
  );
});

describe("the key", () => {
  it("is stored only as a hash and opens the view without a session", async () => {
    const { token, version } = await createKey();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(version).toBe(1);
    const rows = await db.query("select * from private.external_screen_keys");
    expect(JSON.stringify(rows.rows)).not.toContain(token);
    expect(rows.rows[0]).toMatchObject({
      org_id: org,
      token_hash: createHash("sha256").update(token).digest("hex"),
    });
    expect(await read(token)).toMatchObject({ meeting: null, live: null });
  });

  it("missing, malformed, unknown and revoked keys all look the same", async () => {
    const { token } = await createKey();
    expect(await rpc(admin, "revoke_screen_key", [org])).toBe(true);
    for (const bad of [token, "", "corta", "a".repeat(64)])
      expect(await raw(bad)).toEqual({ found: false });
    // Nothing left to revoke.
    expect(await rpc(admin, "revoke_screen_key", [org])).toBe(false);
  });

  it("regenerating kills the previous key at once", async () => {
    const first = await createKey();
    const second = await createKey();
    expect(second.version).toBe(2);
    expect(await read(first.token)).toBeNull();
    expect(await read(second.token)).not.toBeNull();
  });

  it("only an Admin of that church creates, regenerates, revokes or sees it", async () => {
    await createKey();
    for (const user of [coordinator, member, otherAdmin])
      for (const name of [
        "regenerate_screen_key",
        "revoke_screen_key",
        "screen_key_status",
      ])
        await expect(rpc(user, name, [org])).rejects.toMatchObject({
          code: "42501",
        });
    const mine = await rpc(admin, "screen_key_status", [org]);
    expect(mine).toEqual({ createdAt: expect.any(String) });
    expect(JSON.stringify(mine)).not.toMatch(/[0-9a-f]{64}/);
  });

  it("an Admin who lost the approval cannot manage it", async () => {
    await db.exec(
      `update public.memberships set status='pending' where user_id='${admin}'`,
    );
    try {
      await expect(createKey()).rejects.toMatchObject({ code: "42501" });
    } finally {
      await db.exec(
        `update public.memberships set status='approved' where user_id='${admin}'`,
      );
    }
  });

  it("no API role reads the table, and only the server runs the read", async () => {
    const r = await db.query(
      `select c.relrowsecurity rls, has_table_privilege('anon',c.oid,'select') anon, has_table_privilege('authenticated',c.oid,'select') auth, has_table_privilege('service_role',c.oid,'select') service from pg_class c where c.oid='private.external_screen_keys'::regclass`,
    );
    expect(r.rows[0]).toEqual({
      rls: true,
      anon: false,
      auth: false,
      service: false,
    });
    for (const user of [null, admin])
      await expect(
        rpc(user, "external_screen", ["a".repeat(64)]),
      ).rejects.toThrow(/permission denied/);
    for (const name of [
      "regenerate_screen_key",
      "revoke_screen_key",
      "screen_key_status",
    ])
      await expect(rpc(null, name, [org])).rejects.toThrow(/permission denied/);
  });
});

describe("which meeting", () => {
  it("the next published one from today; drafts, cancelled, past and team meetings never", async () => {
    const { token } = await createKey();
    await published("La de ayer", -1);
    await draft("Borrador ficticio", 0, "19:00");
    const cancelled = await published("Cancelada", 0, "21:00");
    await db.exec(
      `update public.meetings set status='cancelled' where id='${cancelled.meetingId}'`,
    );
    const later = await published("La que viene", 3);
    const team = await published("De equipo", 1);
    const parallel = await published("Paralela", 1);
    await db.exec(
      `update public.meetings set owner_team_id='${program}' where id='${team.meetingId}';update public.meetings set parent_meeting_id='${later.meetingId}' where id='${parallel.meetingId}'`,
    );
    const result = await read(token);
    expect(result?.meeting?.id).toBe(later.meetingId);
    expect(result?.live).toBeNull();
  });

  it("never another church's, with either key", async () => {
    const mine = await createKey();
    const theirs = await createKey(otherAdmin, otherOrg);
    const own = await published("Propia", 1);
    expect((await read(theirs.token))?.meeting).toBeNull();
    const foreign = await published(
      "Ajena",
      0,
      "20:00",
      plan(),
      otherAdmin,
      otherOrg,
    );
    expect((await read(mine.token))?.meeting?.id).toBe(own.meetingId);
    expect((await read(theirs.token))?.meeting?.id).toBe(foreign.meetingId);
  });

  it("the live one wins over an earlier one of today", async () => {
    const { token } = await createKey();
    await published("Primera", 0, "18:00");
    const second = await published("Segunda", 0, "20:00");
    await start(second.meetingId);
    expect((await read(token))?.meeting?.title).toBe("Segunda");
  });

  it("one of today whose planned time is over gives way to the next of today", async () => {
    const { token } = await createKey();
    await published("La de la mañana", 0, "01:00");
    expect((await read(token))?.meeting?.title).toBe("La de la mañana");
    await published("La de la noche", 0, "20:00");
    expect((await read(token))?.meeting?.title).toBe("La de la noche");
  });

  it("a live nobody closed stops counting after a day", async () => {
    const { token } = await createKey();
    const old = await published("Olvidada", -7);
    await start(old.meetingId);
    const next = await published("La que viene", 2);
    expect((await read(token))?.meeting?.title).toBe("Olvidada");
    await db.exec(
      `update public.meeting_live_state set started_at=started_at-interval '25 hours'`,
    );
    expect((await read(token))?.meeting?.id).toBe(next.meetingId);
  });

  it("«today» is the church's day, not the server's", async () => {
    const { token } = await createKey();
    // The day before today at UTC+14 is never past at UTC-12.
    const date = (
      await db.query<{ d: string }>(
        `select ((now() at time zone 'Etc/GMT-14')::date-1)::text d`,
      )
    ).rows[0].d;
    const m = await published("Frontera", 5);
    await db.exec(
      `alter table public.meeting_revisions disable trigger user;update public.meeting_revisions set local_date='${date}' where meeting_id='${m.meetingId}';alter table public.meeting_revisions enable trigger user;update public.organizations set timezone='Etc/GMT-14'`,
    );
    expect((await read(token))?.meeting).toBeNull();
    await db.exec(`update public.organizations set timezone='Etc/GMT+12'`);
    const result = await read(token);
    expect(result?.meeting?.title).toBe("Frontera");
    expect(result?.meeting?.timezone).toBe("Etc/GMT+12");
  });
});

describe("what it says", () => {
  it("only the allowed fields, in order, without headers", async () => {
    const { token } = await createKey();
    const m = await published("Domingo ficticio", 1);
    const result = await read(token);
    expect(result).toEqual({
      version: 1,
      serverTime: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/),
      meeting: {
        id: m.meetingId,
        title: "Domingo ficticio",
        startsAt: expect.stringMatching(/:00Z$/),
        timezone: zone,
        blocks: [
          ["Alabanza", 0, 1200],
          ["Libre", 1200, 60],
          ["Ofrenda", 1260, 300],
        ].map(([name, after, durationSeconds]) => ({
          id: expect.any(String),
          name,
          startsAt: new Date(
            Date.parse(result!.meeting!.startsAt) + Number(after) * 1000,
          )
            .toISOString()
            .replace(".000", ""),
          durationSeconds,
          songs: [],
        })),
      },
      live: null,
    });
  });

  it("notes, indications, guests, parts, messages and draft songs never leave", async () => {
    const { token } = await createKey();
    const secret = "NO-DEBE-SALIR";
    const block = {
      ...emptyBlock("Alabanza"),
      durationSeconds: 600,
      notes: secret,
      liveNote: secret,
      guests: [{ name: secret, role: secret }],
      songIds: [song],
      parts: [
        {
          clientKey: crypto.randomUUID(),
          title: secret,
          durationSeconds: 600,
          personId: null,
          note: secret,
          areaNotes: {},
        },
      ],
    } as EditorBlock;
    const m = await published("Domingo ficticio", 0, "20:00", [block]);
    await db.exec(
      `insert into public.block_indications(org_id,meeting_id,block_key,team_id,body) values('${org}','${m.meetingId}','${block.clientKey}','${program}','${secret}')`,
    );
    const s = await start(m.meetingId);
    await rpc(coordinator, "send_live_message", [
      m.meetingId,
      "stage",
      null,
      secret,
    ]);
    // All of it is really stored, so its absence below means something.
    for (const place of [
      `block_details where notes='${secret}'`,
      `meeting_blocks where live_note='${secret}'`,
      `block_guests where name='${secret}'`,
      `block_parts where title='${secret}'`,
      `block_indications where body='${secret}'`,
      `live_messages where body='${secret}'`,
      `block_songs where song_id='${song}'`,
    ])
      expect(
        (await db.query(`select 1 from public.${place}`)).rows.length,
        place,
      ).toBeGreaterThan(0);
    // The songs loaded in the activity wait until Música shares the list.
    const before = await read(token);
    expect(before?.live?.activeBlockId).toBe(s.activeBlockId);
    expect(before?.meeting?.blocks[0].songs).toEqual([]);
    expect(JSON.stringify(await raw(token))).not.toContain(secret);
    await db.query(
      `insert into public.repertoire_shared(meeting_id,org_id,version,items) values($1,$2,1,$3)`,
      [
        m.meetingId,
        org,
        JSON.stringify([
          {
            songId: song,
            title: "Segunda ficticia",
            blockKey: block.clientKey,
            position: 2,
            lyrics: secret,
            key: secret,
          },
          {
            songId: song,
            title: "Canción ficticia",
            artist: "Banda ficticia",
            blockKey: block.clientKey,
            position: 1,
            lyrics: secret,
          },
          {
            songId: song,
            title: secret,
            blockKey: crypto.randomUUID(),
            position: 3,
          },
        ]),
      ],
    );
    expect((await read(token))?.meeting?.blocks[0].songs).toEqual([
      { title: "Canción ficticia", artist: "Banda ficticia" },
      { title: "Segunda ficticia", artist: null },
    ]);
    expect(JSON.stringify(await raw(token))).not.toContain(secret);
  });

  it("an unpublished edit changes nothing, before and during the live", async () => {
    const { token } = await createKey();
    const m = await published();
    const still = async () => {
      const { serverTime, ...rest } = (await read(token))!;
      expect(serverTime).toBeTruthy();
      return rest;
    };
    const edit = async (name: string) => {
      const d = snapshotSchema.parse(
        await rpc(admin, "get_draft_snapshot", [m.meetingId]),
      );
      await rpc(admin, "save_editor_snapshot", [
        m.meetingId,
        d.version,
        await meta("Título sin publicar", 0, "20:00"),
        [{ ...emptyBlock(name) }, ...d.blocks],
      ]);
    };
    const before = await still();
    await edit("Sin publicar");
    expect(await still()).toEqual(before);
    await start(m.meetingId);
    const live = await still();
    expect(live.meeting).toEqual(before.meeting);
    await edit("Tampoco");
    await rpc(admin, "send_live_changes", [m.meetingId]);
    expect(await still()).toEqual(live);
    // Applied: the live moves to the new revision, and so does this view.
    const pending = (await rpc(coordinator, "get_live_pending_changes", [
      m.meetingId,
    ])) as { revisionId: string };
    await rpc(coordinator, "apply_live_changes", [
      m.meetingId,
      pending.revisionId,
      true,
    ]);
    const applied = await still();
    expect(applied.meeting?.blocks.map((b) => b.name)).toContain("Tampoco");
    expect(applied.meeting?.blocks.map((b) => b.id)).toContain(
      applied.live?.activeBlockId,
    );
    // The activity keeps the time it had: it did not start again.
    expect(live.live?.blockStartedAt).toBeTruthy();
    expect(applied.live?.blockStartedAt).toBe(live.live?.blockStartedAt);
  });
});

describe("the live", () => {
  it("moving to the next activity changes the id and its start", async () => {
    const { token } = await createKey();
    const m = await published();
    let s = await start(m.meetingId);
    const first = (await read(token))!;
    expect(first.live).toEqual({
      status: "running",
      activeBlockId: first.meeting!.blocks[0].id,
      blockStartedAt: expect.any(String),
      startedAt: expect.any(String),
    });
    // The first activity started a while ago.
    await db.exec(
      `update private.block_executions set actual_started_at=actual_started_at-interval '10 minutes'`,
    );
    const before = (await read(token))!;
    s = await step(s, "next");
    const after = (await read(token))!;
    expect(after.live?.activeBlockId).toBe(after.meeting!.blocks[1].id);
    expect(
      Date.parse(after.live!.blockStartedAt!) -
        Date.parse(before.live!.blockStartedAt!),
    ).toBeGreaterThanOrEqual(599_000);
    expect(after.live?.startedAt).toBe(before.live?.startedAt);
    // Between activities there is nothing running.
    await step(s, "finish_block");
    expect((await read(token))?.live).toMatchObject({
      status: "running",
      activeBlockId: null,
      blockStartedAt: null,
    });
  });

  it("an activity turned into a header while running is not active", async () => {
    const { token } = await createKey();
    const m = await published();
    await start(m.meetingId);
    const d = snapshotSchema.parse(
      await rpc(admin, "get_draft_snapshot", [m.meetingId]),
    );
    await rpc(admin, "save_editor_snapshot", [
      m.meetingId,
      d.version,
      await meta("Domingo ficticio", 0, "20:00"),
      d.blocks.map((b) =>
        b.name === "Alabanza"
          ? { ...b, kind: "header", durationSeconds: 0 }
          : b,
      ),
    ]);
    await rpc(admin, "send_live_changes", [m.meetingId]);
    const pending = (await rpc(coordinator, "get_live_pending_changes", [
      m.meetingId,
    ])) as { revisionId: string };
    await rpc(coordinator, "apply_live_changes", [
      m.meetingId,
      pending.revisionId,
      true,
    ]);
    const result = await read(token);
    expect(result?.meeting?.blocks.map((b) => b.name)).toEqual([
      "Libre",
      "Ofrenda",
    ]);
    expect(result?.live).toMatchObject({
      status: "running",
      activeBlockId: null,
      blockStartedAt: null,
    });
  });

  it("interrupted keeps the meeting on screen", async () => {
    const { token } = await createKey();
    const m = await published();
    const s = await start(m.meetingId);
    await rpc(coordinator, "request_live_interruption", [m.meetingId]);
    expect((await read(token))?.live?.status).toBe("running");
    await rpc(coordinator, "confirm_live_interruption", [
      m.meetingId,
      "interrupt",
    ]);
    const paused = (await read(token))?.live;
    expect(paused).toMatchObject({
      status: "interrupted",
      activeBlockId: s.activeBlockId,
    });
    expect(paused?.blockStartedAt).toBeTruthy();
    // Resuming moves the start forward by the pause, so it is never counted.
    await new Promise((done) => setTimeout(done, 1100));
    await rpc(coordinator, "resume_live", [m.meetingId, s.activeBlockId, null]);
    const resumed = (await read(token))?.live;
    expect(resumed).toMatchObject({
      status: "running",
      activeBlockId: s.activeBlockId,
    });
    expect(Date.parse(resumed!.blockStartedAt!)).toBeGreaterThan(
      Date.parse(paused!.blockStartedAt!),
    );
  });

  it("finished shows until another one of today takes its place", async () => {
    const { token } = await createKey();
    await published("La que viene", 2);
    const m = await published("La de hoy", 0, "10:00");
    await step(await start(m.meetingId), "close");
    const done = await read(token);
    expect(done?.meeting?.title).toBe("La de hoy");
    expect(done?.live).toMatchObject({
      status: "finished",
      activeBlockId: null,
      blockStartedAt: null,
    });
    await published("La de la noche", 0, "20:00");
    expect(await read(token)).toMatchObject({
      meeting: { title: "La de la noche" },
      live: null,
    });
  });

  it("one of yesterday closed after midnight still shows as finished", async () => {
    const { token } = await createKey();
    await published("La que viene", 2);
    const m = await published("Vigilia", -1, "22:00");
    await step(await start(m.meetingId), "close");
    expect(await read(token)).toMatchObject({
      meeting: { title: "Vigilia" },
      live: { status: "finished" },
    });
    // The next day it gives way to the next meeting.
    await db.query(
      "update public.meeting_live_state set closed_at = closed_at - interval '1 day' where meeting_id = $1",
      [m.meetingId],
    );
    expect(await read(token)).toMatchObject({
      meeting: { title: "La que viene" },
      live: null,
    });
  });
});

it("the read cannot write: Postgres runs it as STABLE", async () => {
  const r = await db.query<{ v: string }>(
    `select provolatile v from pg_proc where oid='public.external_screen(text)'::regprocedure`,
  );
  expect(r.rows[0].v).toBe("s");
});
