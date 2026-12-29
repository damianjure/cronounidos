import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P, org, id, meeting } from "../helpers/e18-world";

// Owner, 29/12/2026: the Responsable of a team always reads the notes linked to
// a meeting and the live messages addressed to their team, also on a day they do
// not serve. Members only when assigned. Fictitious data only.
const MIGRATION = "20270218132500";
type X = Awaited<ReturnType<typeof e18World>>;
let x: X;
const note = async (
  by: number,
  teams: string[],
  body = "Traer el micrófono",
  mentions: number[] = [],
  at: string | null = meeting,
) =>
  (
    await x.w.as<{ id: string }>(
      by,
      `select public.create_team_note('${org}',${at ? `'${at}'` : "null"},array['${teams.join("','")}']::uuid[],array[${mentions.map((n) => `'${id(n)}'`).join(",")}]::uuid[],'${body}') as id`,
    )
  ).rows[0].id;
const reads = async (who: number | null, noteId: string) =>
  (await x.outcome(who, `select public.open_team_note('${noteId}')`)) ===
  "ALLOWED";
const listed = async (who: number, noteId: string) =>
  (
    await x.w.as<{ r: { id: string; unread: boolean }[] }>(
      who,
      `select public.list_team_notes('${org}') as r`,
    )
  ).rows[0].r.find((n) => n.id === noteId);
const noteNotices = async (who: number, noteId: string) =>
  (await x.notices(who)).filter((n) => n.payload_json.noteId === noteId).length;
const assign = (person: string, team: string, status = "pending", n = 720) =>
  x.w.db.exec(
    `insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status) values('${id(n)}','${org}','${meeting}','${id(702)}','${person}','${team}','${status}')`,
  );
const setStatus = (status: string, n = 720) =>
  x.w.db.exec(
    `update public.assignments set status='${status}' where id='${id(n)}'`,
  );
const wipe = () =>
  x.w.db.exec(
    `delete from public.live_messages; delete from public.assignment_notifications; delete from public.team_notes; delete from public.assignment_events; delete from public.assignments`,
  );
const block = () =>
  x.w.db.exec(
    `alter table public.meeting_blocks disable trigger user;
     insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds) values('${id(702)}','${org}','${id(701)}',0,'Alabanza',1200);
     alter table public.meeting_blocks enable trigger user`,
  );

describe("notes linked to a meeting", () => {
  beforeAll(async () => {
    x = await e18World();
    await block();
  });
  afterAll(async () => await x.w.db.close());
  beforeEach(wipe);

  it("the Responsable reads it, with notice and unread, without serving that day", async () => {
    const n = await note(U.musicCollab, [x.teams.sound]);
    expect(await noteNotices(U.soundResp, n)).toBe(1);
    expect(await listed(U.soundResp, n)).toMatchObject({ unread: true });
    expect(await reads(U.soundResp, n)).toBe(true);
  });

  it("nobody else gains anything: member without a post, other teams, another church, anon", async () => {
    const n = await note(U.musicCollab, [x.teams.sound]);
    for (const who of [
      U.soundCollab,
      U.musicResp,
      U.programResp,
      U.plain,
      U.foreignAdmin,
      U.foreignResp,
      null,
    ])
      expect(await reads(who, n), `user ${who}`).toBe(false);
    expect(await noteNotices(U.soundCollab, n)).toBe(0);
    // A member with a post keeps reading it, as before.
    await assign(P.soundCollab, x.teams.sound);
    expect(await reads(U.soundCollab, n)).toBe(true);
  });

  it("a note with mentions is still only for whoever it mentions", async () => {
    const n = await note(U.musicCollab, [x.teams.sound], "Solo para Luis", [
      U.soundCollab,
    ]);
    expect(await reads(U.soundResp, n)).toBe(false);
    expect(await noteNotices(U.soundResp, n)).toBe(0);
    expect(await reads(U.soundCollab, n)).toBe(true);
  });

  it("a Responsable who says «No puedo» keeps the note and its notice; a member loses both", async () => {
    await assign(P.musicResp, x.teams.music);
    await assign(P.musicCollab, x.teams.music, "pending", 721);
    const n = await note(U.soundResp, [x.teams.music]);
    await setStatus("unavailable");
    await setStatus("unavailable", 721);
    expect(await reads(U.musicResp, n)).toBe(true);
    expect(await noteNotices(U.musicResp, n)).toBe(1);
    expect(await reads(U.musicCollab, n)).toBe(false);
    expect(await noteNotices(U.musicCollab, n)).toBe(0);
    // Answering again does not duplicate the notice.
    await setStatus("confirmed");
    expect(await noteNotices(U.musicResp, n)).toBe(1);
  });

  it("the Responsable is told of the replies too", async () => {
    const n = await note(U.musicCollab, [x.teams.sound]);
    await x.w.as(U.admin, `select public.reply_team_note('${n}','Va')`);
    expect(await noteNotices(U.soundResp, n)).toBe(2);
  });

  it("losing the role takes the note and its notice; a new Responsable reads it", async () => {
    const n = await note(U.musicCollab, [x.teams.sound]);
    await x.w.save(U.soundResp, null, [
      { team: x.teams.sound, level: "collaborator" },
    ]);
    expect(await reads(U.soundResp, n)).toBe(false);
    expect(await noteNotices(U.soundResp, n)).toBe(0);
    await x.w.save(U.soundResp, null, [
      { team: x.teams.sound, level: "responsible" },
    ]);
    expect(await reads(U.soundResp, n)).toBe(true);
  });

  it("declined, lost the role and then says yes: the note comes back with its notice", async () => {
    await assign(P.musicResp, x.teams.music);
    const n = await note(U.soundResp, [x.teams.music]);
    await setStatus("unavailable");
    await x.w.save(U.musicResp, null, [
      { team: x.teams.music, level: "collaborator" },
    ]);
    expect(await reads(U.musicResp, n)).toBe(false);
    expect(await noteNotices(U.musicResp, n)).toBe(0);
    await setStatus("confirmed");
    expect(await reads(U.musicResp, n)).toBe(true);
    expect(await noteNotices(U.musicResp, n)).toBe(1);
    await x.w.save(U.musicResp, null, [
      { team: x.teams.music, level: "responsible" },
    ]);
  });

  it("saving the same access again does not take the notice away", async () => {
    const n = await note(U.musicCollab, [x.teams.sound]);
    await x.w.save(U.soundResp, null, [
      { team: x.teams.sound, level: "responsible" },
    ]);
    expect(await noteNotices(U.soundResp, n)).toBe(1);
  });

  it("a suspended Responsable does not read it", async () => {
    const n = await note(U.musicCollab, [x.teams.sound]);
    const state = (s: string) =>
      x.w.db.exec(
        `update public.memberships set status='${s}' where user_id='${id(U.soundResp)}'`,
      );
    await state("suspended");
    expect(await reads(U.soundResp, n)).toBe(false);
    await state("approved");
  });
});

describe("team_note_reach: who would read it, before sending", () => {
  type Gap = {
    meetingId: string;
    teamId: string;
    posts: boolean;
    lead: boolean;
  };
  const reach = async (who: number | null, teams: string[], at = meeting) =>
    (
      await x.w.as<{ r: Gap[] }>(
        who,
        `select public.team_note_reach('${org}',array['${at}']::uuid[],array['${teams.join("','")}']::uuid[]) as r`,
      )
    ).rows[0].r;
  beforeAll(async () => {
    x = await e18World();
    await block();
  });
  afterAll(async () => await x.w.db.close());
  beforeEach(wipe);

  it("says it for a team with nobody that day, with and without Responsable", async () => {
    const { sound, stream } = x.teams;
    const gaps = await reach(U.musicResp, [sound, stream]);
    expect(gaps).toHaveLength(2);
    expect(gaps).toEqual(
      expect.arrayContaining([
        { meetingId: meeting, teamId: sound, posts: false, lead: true },
        { meetingId: meeting, teamId: stream, posts: false, lead: false },
      ]),
    );
    // And it is true: the team without a Responsable gets no reader.
    const n = await note(U.musicResp, [stream]);
    expect(
      (await x.w.db.query(`select * from private.note_readers('${n}')`)).rows,
    ).toEqual([]);
  });

  it("says nothing once somebody with an account has a post", async () => {
    await assign(P.soundCollab, x.teams.sound);
    expect(await reach(U.musicResp, [x.teams.sound])).toEqual([]);
    await setStatus("unavailable");
    expect(await reach(U.musicResp, [x.teams.sound])).toHaveLength(1);
  });

  it("tells apart a post held by somebody without an account", async () => {
    await assign(P.noAccount, x.teams.music);
    expect(await reach(U.soundResp, [x.teams.music])).toEqual([
      { meetingId: meeting, teamId: x.teams.music, posts: true, lead: true },
    ]);
  });

  it("refuses who cannot send notes, another church and anon; hides a draft", async () => {
    for (const who of [U.plain, U.foreignAdmin, null])
      expect(
        await x.outcome(
          who,
          `select public.team_note_reach('${org}',array['${meeting}']::uuid[],array['${x.teams.sound}']::uuid[])`,
        ),
        `user ${who}`,
      ).not.toBe("ALLOWED");
    await x.w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(790)}','${org}','Borrador',current_date+9,'10:00')`,
    );
    expect(await reach(U.soundCollab, [x.teams.sound], id(790))).toEqual([]);
  });
});

describe("live messages", () => {
  const send = (target: string, team: string | null, body = "Vengan ya") =>
    x.outcome(
      U.admin,
      `select public.send_live_message('${meeting}','${target}',${team ? `'${team}'` : "null"},'${body}')`,
    );
  const got = async (who: number) =>
    (await x.notices(who, "live_message")).map((n) => n.payload_json.audience);
  const offered = async () =>
    (
      await x.w.as<{ s: { messageTeams: { name: string }[] } }>(
        U.admin,
        `select public.get_live_snapshot('${meeting}') as s`,
      )
    ).rows[0].s.messageTeams.map((t) => t.name);
  beforeAll(async () => {
    x = await e18World();
    await block();
  });
  afterAll(async () => await x.w.db.close());
  beforeEach(wipe);

  it("reaches the Responsable of a team with nobody that day, and only them", async () => {
    expect(await offered()).toContain("Sonido");
    expect(await send("team", x.teams.sound)).toBe("ALLOWED");
    expect(await got(U.soundResp)).toEqual(["Sonido"]);
    for (const who of [
      U.soundCollab,
      U.musicResp,
      U.musicCollab,
      U.programResp,
      U.plain,
      U.foreignAdmin,
    ])
      expect(await got(who), `user ${who}`).toEqual([]);
    // They can read it under RLS, not only have the row.
    expect(
      await x.rows(
        U.soundResp,
        `select kind from public.assignment_notifications where kind='live_message'`,
      ),
    ).toHaveLength(1);
  });

  it("one notice for a Responsable who also serves", async () => {
    await assign(P.musicResp, x.teams.music);
    await send("team", x.teams.music);
    expect(await got(U.musicResp)).toHaveLength(1);
  });

  it("a team with nobody and no Responsable, or of another church, is refused", async () => {
    expect(await offered()).not.toContain("Stream");
    expect(await send("team", x.teams.stream)).toMatch(/Invalid target/);
    expect(await send("team", x.w.foreignTeam)).toMatch(/Invalid target/);
  });

  it("«Todos los equipos» adds the Responsables of the teams of that meeting only", async () => {
    await assign(P.musicCollab, x.teams.music);
    await send("all", null);
    expect(await got(U.musicCollab)).toEqual(["Todos los equipos"]);
    expect(await got(U.musicResp)).toEqual(["Todos los equipos"]);
    expect(await got(U.soundResp)).toEqual([]);
  });

  it("a team's own meeting is not announced to the Responsable of another team", async () => {
    await x.w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values('${id(791)}','${org}','Ensayo',current_date+2,'20:00','${x.teams.music}')`,
    );
    const leads = await x.w.db.query<{ user_id: string }>(
      `select user_id from private.live_message_leads('${id(791)}')`,
    );
    expect(leads.rows.map((r) => r.user_id)).toEqual([id(U.musicResp)]);
  });
});

describe("notes written before the migration", () => {
  it("stay closed to the Responsable; the next one is open", async () => {
    x = await e18World(MIGRATION);
    const old = await note(U.musicCollab, [x.teams.sound], "Nota vieja");
    expect(await reads(U.soundResp, old)).toBe(false);
    await x.w.applyFrom(MIGRATION);
    expect(await reads(U.soundResp, old)).toBe(false);
    expect(await listed(U.soundResp, old)).toBeUndefined();
    expect(await noteNotices(U.soundResp, old)).toBe(0);
    const fresh = await note(U.musicCollab, [x.teams.sound], "Nota nueva");
    expect(await reads(U.soundResp, fresh)).toBe(true);
    await x.w.db.close();
  }, 120_000);
});
