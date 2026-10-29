import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  blockKey,
  createWorld,
  foreignMeeting,
  foreignMusic,
  id,
  meeting,
  multimedia,
  music,
  org,
  otherOrg,
  sound,
  stream,
} from "../helpers/music-fixture";

// U8 — Música prepares the repertoire; only the Música Responsable (or Admin)
// shares it. Multimedia sees song + lyrics «en preparación» and nothing else;
// other areas see only the frozen shared copy; anon sees nothing.
let db: Db;
let s1: string, s2: string, s3: string;
const PL = "https://open.spotify.com/playlist/1234567890123456789012";
const items = (...x: object[]) => `'${JSON.stringify(x)}'::jsonb`;
const item = (song: string, extra: object = {}) => ({
  songId: song,
  blockKey,
  key: "G",
  ...extra,
});
const save = (u: number | null, its: string, playlist: string | null = null) =>
  as(
    db,
    u,
    `select public.save_repertoire('${meeting}',${its},${playlist ? `'${playlist}'` : "null"},coalesce((public.get_repertoire('${meeting}')->>'version')::integer,0))`,
  );
const share = (u: number | null) =>
  as(db, u, `select public.share_repertoire('${meeting}') as v`);
const get = async (u: number | null) =>
  (await as(db, u, `select public.get_repertoire('${meeting}') as r`)).rows[0]
    .r;
const notices = (u: number, kind = "repertoire_shared") =>
  as(
    db,
    u,
    `select payload_json from public.assignment_notifications where kind='${kind}' order by created_at`,
  ).then((r) => r.rows.map((x) => x.payload_json));

beforeAll(async () => {
  db = await createWorld();
  const mk = async (t: string) =>
    (
      await as(
        db,
        U.musicResp,
        `select public.add_library_song('${org}','${t}','X','both') as s`,
      )
    ).rows[0].s as string;
  [s1, s2, s3] = [
    await mk("Canción Uno"),
    await mk("Canción Dos"),
    await mk("Canción Tres"),
  ];
  await db.exec(
    `update public.songs set lyrics='Letra uno' where id='${s1}';update public.songs set lyrics='Letra dos' where id='${s2}'`,
  );
  await as(
    db,
    U.musicResp,
    `select public.save_song_private('${org}','${s1}','C G Am F','no subir el tono')`,
  );
});
afterAll(async () => await db.close());

describe("saving the repertoire", () => {
  it("is allowed to Música Responsable and Colabora and Admin", async () => {
    for (const u of [U.musicResp, U.musicCollab, U.admin])
      await save(u, items(item(s1), item(s2)), PL);
  });
  it("is refused to Solo ve, other areas, Producción, pastor, plain, foreign and anon", async () => {
    for (const u of [
      U.musicViewer,
      U.mmResp,
      U.soundResp,
      U.production,
      U.pastor,
      U.plain,
      U.foreignResp,
      null,
    ])
      await expect(save(u, items(item(s1)))).rejects.toThrow();
  });
  it("validates songs, blocks, duplicates and the playlist", async () => {
    await expect(save(U.musicResp, items(item(id(999))))).rejects.toThrow(
      /Invalid song/,
    );
    await expect(
      save(U.musicResp, items({ songId: s1, blockKey: id(998) })),
    ).rejects.toThrow(/Invalid block/);
    await expect(save(U.musicResp, items(item(s1), item(s1)))).rejects.toThrow(
      /Duplicate/,
    );
    await expect(
      save(
        U.musicResp,
        items(item(s1)),
        "https://evil.example/playlist/1234567890123456789012",
      ),
    ).rejects.toThrow(/Invalid playlist/);
    await save(U.musicResp, items(item(s1), item(s2)), PL);
  });
  it("cannot touch another org's meeting", async () => {
    await expect(
      as(
        db,
        U.musicResp,
        `select public.save_repertoire('${foreignMeeting}',${items(item(s1))},null,0)`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });
  it("blocks direct writes to the repertoire tables", async () => {
    for (const t of [
      "meeting_repertoire",
      "repertoire_items",
      "repertoire_shared",
    ])
      for (const u of [U.musicResp, U.admin, null])
        await expect(as(db, u, `delete from public.${t}`)).rejects.toThrow();
  });
});

describe("what each viewer gets", () => {
  it("gives Música the full draft with chords and private notes", async () => {
    const r = await get(U.musicCollab);
    expect(r.scope).toBe("music");
    expect(r.items).toHaveLength(2);
    expect(r.items[0]).toMatchObject({
      title: "Canción Uno",
      key: "G",
      lyrics: "Letra uno",
      chords: "C G Am F",
      notes: "no subir el tono",
    });
    expect(r.playlist).toBe(PL);
    expect(r.blocks.map((b: { name: string }) => b.name)).toEqual([
      "Alabanza",
      "Prédica",
    ]);
    expect(r.canWrite).toBe(true);
    expect((await get(U.musicViewer)).canWrite).toBe(false);
    expect((await get(U.musicResp)).canShare).toBe(true);
    expect(r.canShare).toBe(false);
  });
  it("still gives chords and notes to the Responsable, Colabora and Admin", async () => {
    for (const u of [U.musicResp, U.musicCollab, U.admin])
      expect((await get(u)).items[0]).toMatchObject({
        chords: "C G Am F",
        notes: "no subir el tono",
      });
  });
  it("keeps chords and private notes from Música Solo ve, like the song_private policy", async () => {
    const r = await get(U.musicViewer);
    expect(r.scope).toBe("music");
    expect(r.items[0]).toMatchObject({
      title: "Canción Uno",
      lyrics: "Letra uno",
    });
    expect(JSON.stringify(r)).not.toMatch(/C G Am F|no subir el tono/);
    expect(r.canWrite).toBe(false);
  });
  it("gives Multimedia song + lyrics «en preparación» before anything is shared, and no chords, notes, keys or playlist", async () => {
    for (const u of [U.mmResp, U.mmCollab]) {
      const r = await get(u);
      expect(r.scope).toBe("multimedia");
      expect(r.inPreparation).toBe(true);
      expect(r.items.map((x: { title: string }) => x.title)).toEqual([
        "Canción Uno",
        "Canción Dos",
      ]);
      expect(r.items[0].lyrics).toBe("Letra uno");
      const text = JSON.stringify(r);
      expect(text).not.toMatch(
        /C G Am F|no subir el tono|chords|notes|"key"|spotify/,
      );
    }
  });
  it("shows other areas nothing before sharing", async () => {
    for (const u of [U.soundResp, U.assigned, U.production]) {
      const r = await get(u);
      expect(r.scope).toBe("shared");
      expect(r.shared).toBeNull();
    }
  });
  it("refuses people outside the meeting and anon", async () => {
    for (const u of [U.plain, U.streamCollab, U.foreignResp, null])
      await expect(get(u)).rejects.toThrow();
  });
});

describe("sharing", () => {
  it("is only for the Música Responsable and Admin", async () => {
    for (const u of [
      U.musicCollab,
      U.musicViewer,
      U.mmResp,
      U.production,
      U.pastor,
      U.plain,
      null,
    ])
      await expect(share(u)).rejects.toThrow(/Forbidden|permission/);
    await expect(share(U.foreignResp)).rejects.toThrow();
  });
  it("freezes a copy without chords or notes and notices the other areas", async () => {
    const v = (await share(U.musicResp)).rows[0].v;
    expect(v).toBe(1);
    for (const u of [U.soundResp, U.assigned, U.production, U.mmResp]) {
      const r = await get(u);
      const shared = u === U.mmResp ? r : r;
      expect(JSON.stringify(shared)).not.toMatch(/C G Am F|no subir el tono/);
    }
    const r = await get(U.soundResp);
    expect(r.shared.version).toBe(1);
    expect(r.shared.items.map((x: { title: string }) => x.title)).toEqual([
      "Canción Uno",
      "Canción Dos",
    ]);
    expect(r.shared.items[0]).toMatchObject({ key: "G", lyrics: "Letra uno" });
    expect(r.shared.playlist).toBe(PL);
    const n = await notices(U.soundResp);
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({
      reshared: false,
      added: ["Canción Uno", "Canción Dos"],
    });
    expect(await notices(U.assigned)).toHaveLength(1);
    expect(await notices(U.production)).toHaveLength(1);
    expect(await notices(U.mmResp)).toHaveLength(1);
    expect(await notices(U.musicResp)).toHaveLength(0);
    expect(await notices(U.plain)).toHaveLength(0);
  });
  it("tells Multimedia it is no longer «en preparación» once shared, and again after an edit", async () => {
    expect((await get(U.mmResp)).inPreparation).toBe(false);
    await save(U.musicResp, items(item(s1), item(s3, { key: "D" })), PL);
    expect((await get(U.mmResp)).inPreparation).toBe(true);
  });
  it("keeps the copy when Música edits afterwards, with no notice", async () => {
    await save(U.musicResp, items(item(s1), item(s3, { key: "D" })), PL);
    const r = await get(U.soundResp);
    expect(r.shared.items.map((x: { title: string }) => x.title)).toEqual([
      "Canción Uno",
      "Canción Dos",
    ]);
    expect(await notices(U.soundResp)).toHaveLength(1);
    expect((await get(U.musicResp)).items[1].title).toBe("Canción Tres");
  });
  it("re-sharing notices with the added, removed and changed songs", async () => {
    await save(
      U.musicResp,
      items(item(s1, { key: "A" }), item(s3, { key: "D" })),
      PL,
    );
    expect((await share(U.admin)).rows[0].v).toBe(2);
    const n = await notices(U.soundResp);
    expect(n).toHaveLength(2);
    expect(n[1]).toMatchObject({
      reshared: true,
      added: ["Canción Tres"],
      removed: ["Canción Dos"],
      changed: ["Canción Uno"],
    });
    expect((await get(U.soundResp)).shared.version).toBe(2);
  });
  it("is locked once the live starts, for saving and sharing", async () => {
    await db.exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version) select '${meeting}','${org}',id,'running',now(),1 from public.meeting_revisions where meeting_id='${meeting}' limit 1`,
    );
    await expect(share(U.musicResp)).rejects.toThrow(/Live started/);
    await expect(save(U.musicResp, items(item(s1)))).rejects.toThrow(
      /Live started/,
    );
    await db.exec(
      `delete from public.meeting_live_state where meeting_id='${meeting}'`,
    );
  });
  it("refuses to share an empty repertoire", async () => {
    await save(U.musicResp, items());
    await expect(share(U.musicResp)).rejects.toThrow(/Empty repertoire/);
  });
});

describe("area-state hook (A11/A36/A39)", () => {
  const setState = (team: string, state: string) =>
    db.exec(
      `insert into public.meeting_area_state(org_id,meeting_id,team_id,state) values('${org}','${meeting}','${team}','${state}')
       on conflict (meeting_id,team_id) do update set state=excluded.state`,
    );
  const states = async () =>
    Object.fromEntries(
      (
        await db.query<{ team_id: string; state: string }>(
          `select team_id,state from public.meeting_area_state where meeting_id='${meeting}'`,
        )
      ).rows.map((r) => [r.team_id, r.state]),
    );
  it("resets Música and Multimedia to Pendiente when the repertoire is shared, and only them", async () => {
    await save(U.musicResp, items(item(s1), item(s2)), PL);
    await setState(music, "ready");
    await setState(multimedia, "ready");
    await setState(sound, "ready");
    await setState(stream, "not_involved");
    await share(U.musicResp);
    expect(await states()).toEqual({
      [music]: "pending",
      [multimedia]: "pending",
      [sound]: "ready",
      [stream]: "not_involved",
    });
  });
  it("wakes a No interviene Multimedia and leaves other meetings alone", async () => {
    await setState(multimedia, "not_involved");
    await db.exec(
      `insert into public.meeting_area_state(org_id,meeting_id,team_id,state) values('${otherOrg}','${foreignMeeting}','${foreignMusic}','ready')`,
    );
    await save(U.musicResp, items(item(s1), item(s3)), PL);
    await share(U.musicResp);
    expect((await states())[multimedia]).toBe("pending");
    const other = await db.query<{ state: string }>(
      `select state from public.meeting_area_state where meeting_id='${foreignMeeting}'`,
    );
    expect(other.rows[0].state).toBe("ready");
  });
});

describe("A11 reset only when something changed", () => {
  const setState = (team: string, state: string) =>
    db.exec(
      `insert into public.meeting_area_state(org_id,meeting_id,team_id,state) values('${org}','${meeting}','${team}','${state}')
       on conflict (meeting_id,team_id) do update set state=excluded.state`,
    );
  const state = async (team: string) =>
    (
      await db.query<{ state: string }>(
        `select state from public.meeting_area_state where meeting_id='${meeting}' and team_id='${team}'`,
      )
    ).rows[0]?.state;
  const areaNotices = async (u: number) =>
    (
      await as(
        db,
        u,
        `select payload_json from public.assignment_notifications where kind='area_reset' order by created_at`,
      )
    ).rows.map((r) => r.payload_json);
  it("keeps Lista when the repertoire is shared again unchanged", async () => {
    await save(U.musicResp, items(item(s1), item(s2)), PL);
    await share(U.musicResp);
    await setState(music, "ready");
    await setState(multimedia, "ready");
    await share(U.musicResp);
    expect(await state(music)).toBe("ready");
    expect(await state(multimedia)).toBe("ready");
  });
  it("resets when a song, its key or the playlist changed", async () => {
    await save(U.musicResp, items(item(s1, { key: "A" }), item(s2)), PL);
    await share(U.musicResp);
    expect(await state(music)).toBe("pending");
    await setState(music, "ready");
    await share(U.musicResp);
    expect(await state(music)).toBe("ready");
    await save(
      U.musicResp,
      items(item(s1, { key: "A" }), item(s2)),
      "https://open.spotify.com/playlist/abcdefghijklmnopqrstuv",
    );
    await share(U.musicResp);
    expect(await state(music)).toBe("pending");
  });
  it("notifies the affected area Responsables with what changed, not the unaffected ones", async () => {
    await save(U.musicResp, items(item(s1, { key: "A" }), item(s3)), PL);
    await setState(music, "ready");
    await setState(multimedia, "ready");
    await setState(sound, "ready");
    await share(U.musicResp);
    expect((await areaNotices(U.mmResp)).at(-1)).toMatchObject({
      team: "Multimedia",
      added: ["Canción Tres"],
      removed: ["Canción Dos"],
    });
    // the sharer already knows
    expect(await areaNotices(U.musicResp)).toEqual([]);
    expect(await areaNotices(U.soundResp)).toEqual([]);
    expect(await areaNotices(U.mmCollab)).toEqual([]);
  });
  it("does not notify when an unchanged re-share resets nothing", async () => {
    const before = (await areaNotices(U.mmResp)).length;
    await setState(multimedia, "ready");
    await share(U.musicResp);
    expect((await areaNotices(U.mmResp)).length).toBe(before);
  });
  it("keeps the area Pendiente after an unrelated task is closed, until the Responsable sets it", async () => {
    await db.exec(
      `insert into public.area_tasks(org_id,meeting_id,team_id,title,required,done) values('${org}','${meeting}','${multimedia}','Revisar letras',true,true),('${org}','${meeting}','${multimedia}','Otra',true,false)`,
    );
    await setState(multimedia, "ready");
    await save(U.musicResp, items(item(s1, { key: "B" }), item(s3)), PL);
    await share(U.musicResp);
    expect(await state(multimedia)).toBe("pending");
    const other = (
      await db.query<{ id: string }>(
        `select id from public.area_tasks where team_id='${multimedia}' and title='Otra'`,
      )
    ).rows[0].id;
    await as(
      db,
      U.mmResp,
      `select public.set_area_task_done('${other}', true)`,
    );
    expect(await state(multimedia)).toBe("pending");
    await as(
      db,
      U.mmResp,
      `select public.set_area_task_done('${other}', false)`,
    );
    await as(
      db,
      U.mmResp,
      `select public.set_area_task_done('${other}', true)`,
    );
    expect(await state(multimedia)).toBe("pending");
    await as(
      db,
      U.mmResp,
      `select public.set_area_state('${meeting}','${multimedia}','ready')`,
    );
    expect(await state(multimedia)).toBe("ready");
    // the hold is released: normal automatic behaviour again
    await as(
      db,
      U.mmResp,
      `select public.set_area_task_done('${other}', false)`,
    );
    expect(await state(multimedia)).toBe("pending");
    await as(
      db,
      U.mmResp,
      `select public.set_area_task_done('${other}', true)`,
    );
    expect(await state(multimedia)).toBe("ready");
  });
});

describe("songs.lyrics is written only by Música writers", () => {
  const setLyrics = (u: number, song: string) =>
    as(db, u, `update public.songs set lyrics='Cambiada' where id='${song}'`);
  it("refuses a plan holder outside Música and Solo ve, and keeps the material untouched", async () => {
    await db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.mmResp)}','plan'),('${org}','${id(U.mmResp)}','read_content'),('${org}','${id(U.musicViewer)}','plan'),('${org}','${id(U.musicViewer)}','read_content') on conflict do nothing`,
    );
    for (const u of [U.mmResp, U.musicViewer])
      await expect(setLyrics(u, s1)).rejects.toThrow(/Forbidden/);
    await expect(
      as(
        db,
        U.mmResp,
        `insert into public.songs(org_id,title,lyrics) values('${org}','Directa','x')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect(
      (
        await db.query<{ lyrics: string }>(
          `select lyrics from public.songs where id='${s1}'`,
        )
      ).rows[0].lyrics,
    ).toBe("Letra uno");
  });
  it("still lets that plan holder edit other song columns", async () => {
    await as(
      db,
      U.mmResp,
      `update public.songs set artist='Otro' where id='${s1}'`,
    );
  });
  it("allows Música Responsable, Colabora and Admin", async () => {
    await db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.musicResp)}','plan'),('${org}','${id(U.musicResp)}','read_content'),('${org}','${id(U.musicCollab)}','plan'),('${org}','${id(U.musicCollab)}','read_content') on conflict do nothing`,
    );
    for (const u of [U.musicResp, U.musicCollab, U.admin])
      await setLyrics(u, s1);
  });
});

describe("hardening", () => {
  it("makes the new SECURITY DEFINER functions set search_path and hide from anon", async () => {
    const rows = (
      await db.query<{ proname: string; cfg: string[] | null; anon: boolean }>(
        `select p.proname, p.proconfig as cfg, has_function_privilege('anon', p.oid, 'execute') as anon from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('save_repertoire','share_repertoire','get_repertoire')`,
      )
    ).rows;
    expect(rows).toHaveLength(3);
    for (const r of rows) {
      expect(r.anon).toBe(false);
      expect(String(r.cfg)).toMatch(/search_path/);
    }
  });
});
