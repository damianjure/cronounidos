import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 stage 2, S7: a Responsable de equipo can READ the whole draft of a meeting
// (get_draft_snapshot), without editing or publishing it. Nobody else gains it.
let w: World;
let meeting = "";
let draft = "";
const draftOf = (by: number | null) =>
  w.as<{ r: { meetingId: string; revisionId: string; blocks: unknown[] } }>(
    by,
    `select public.get_draft_snapshot('${meeting}') r`,
  );

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
  await w.save(U.pastor, "consulta");
  const created = await w.as<{
    result: { meetingId: string; version: number; revisionId: string };
  }>(
    U.admin,
    `select public.create_editor_meeting('${org}','${JSON.stringify({
      title: "Reunión DEMO",
      date: "2026-12-06",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    })}'::jsonb,null) result`,
  );
  meeting = created.rows[0].result.meetingId;
  draft = created.rows[0].result.revisionId;
});
afterAll(async () => await w.db.close());

describe("reading the draft", () => {
  it("a Responsable de equipo reads the whole draft, any team", async () => {
    for (const who of [U.musicResp, U.soundResp]) {
      const r = (await draftOf(who)).rows[0].r;
      expect(r.meetingId).toBe(meeting);
      expect(r.revisionId).toBe(draft);
      expect(Array.isArray(r.blocks)).toBe(true);
    }
  });

  it("it is the same draft an editor gets", async () => {
    const editor = await w.as<{ r: unknown }>(
      U.admin,
      `select public.get_editor_snapshot('${meeting}') r`,
    );
    expect((await draftOf(U.musicResp)).rows[0].r).toEqual(editor.rows[0].r);
  });

  it("Programa keeps what it had: Responsable and Integrante read it as before", async () => {
    for (const who of [U.programResp, U.programCollab, U.admin])
      expect((await draftOf(who)).rows[0].r.meetingId).toBe(meeting);
  });

  it("nobody else: Integrante de equipo, Pastor, member without access, foreign organization, anon", async () => {
    for (const who of [
      U.musicCollab,
      U.pastor,
      U.plain,
      U.foreignAdmin,
      U.foreignResp,
    ])
      await expect(draftOf(who)).rejects.toThrow(/Forbidden/);
    await expect(draftOf(null)).rejects.toThrow();
  });

  it("Pastor combined with Responsable de equipo reads it through the Responsable access only", async () => {
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${id(U.other)}',null,null,'[{"team":"${w.teams.music}","level":"responsible"}]'::jsonb,true)`,
    );
    expect((await draftOf(U.other)).rows[0].r.meetingId).toBe(meeting);
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${id(U.other)}',null,null,'[]'::jsonb,true)`,
    );
    await expect(draftOf(U.other)).rejects.toThrow(/Forbidden/); // Pastor alone does not read it
  });

  it("revocation is immediate, also for an open screen", async () => {
    await expect(draftOf(U.musicResp)).resolves.toBeTruthy();
    await w.save(U.musicResp, null, []);
    await expect(draftOf(U.musicResp)).rejects.toThrow(/Forbidden/);
    await w.save(U.musicResp, null, [
      { team: w.teams.music, level: "responsible" },
    ]);
  });

  it("an unknown meeting is refused", async () => {
    await expect(
      w.as(U.musicResp, `select public.get_draft_snapshot('${id(999)}')`),
    ).rejects.toThrow(/Forbidden/);
  });
});

describe("reading is not editing or publishing", () => {
  it("the editor snapshot, saving and publishing stay closed to the Responsable", async () => {
    await expect(
      w.as(U.musicResp, `select public.get_editor_snapshot('${meeting}')`),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      w.as(
        U.musicResp,
        `select public.save_editor_snapshot('${meeting}',1,'{}'::jsonb,'[]'::jsonb)`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      w.as(
        U.musicResp,
        `select public.publish_revision('${meeting}','${draft}',1)`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });

  it("RLS did not widen: the Responsable still sees no draft revision or block row directly", async () => {
    const r = await w.as(
      U.musicResp,
      `select id from public.meeting_revisions where id='${draft}'`,
    );
    expect(r.rows).toEqual([]);
    const b = await w.as(
      U.musicResp,
      `select id from public.meeting_blocks where revision_id='${draft}'`,
    );
    expect(b.rows).toEqual([]);
  });
});

describe("Responsables of teams Programa runs do not read drafts", () => {
  it("Programa cannot delegate draft reading by creating a team and naming a Responsable", async () => {
    const t = (
      await w.as<{ id: string }>(
        U.programResp,
        `select public.create_team('${org}','Jóvenes') as id`,
      )
    ).rows[0].id;
    await w.as(
      U.programResp,
      `select public.set_team_responsible('${t}','${id(U.musicCollab)}',true)`,
    );
    const p = await w.db.query<{ id: string }>(
      `select id from public.team_responsible_proposals where team_id='${t}' and status='pending'`,
    );
    await w.as(
      U.musicCollab,
      `select public.respond_team_responsible('${p.rows[0].id}',true)`,
    );
    await expect(draftOf(U.musicCollab)).rejects.toThrow();
  });

  it("a Responsable of an inactive team does not read either", async () => {
    await w.db.query(
      `update public.teams set active=false where id='${w.teams.music}'`,
    );
    await expect(draftOf(U.musicResp)).rejects.toThrow();
    await w.db.query(
      `update public.teams set active=true where id='${w.teams.music}'`,
    );
  });
});
