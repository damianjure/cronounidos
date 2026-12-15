import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  blockKey,
  createWorld,
  id,
  meeting,
  org,
  otherOrg,
} from "../helpers/music-fixture";

// Deshacer del repertorio y de los acordes (decisión del 10/12/2026): se restaura
// la versión anterior (repertorio: últimas 10 fotos por reunión, solo la lista
// de Música, sin volver a compartir, bloqueado con el vivo; acordes: solo la
// última versión, cifrado y tono juntos, la nota interna no se toca).
let db: Db;
const s1 = id(900),
  s2 = id(901),
  s3 = id(902),
  foreignSong = id(903),
  playlistA = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
  playlistB = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5N";

const row = (song: string, key?: string) => ({
  songId: song,
  blockKey,
  ...(key ? { key } : {}),
});
const saveRep = (
  u: number | null,
  items: object[],
  playlist: string | null = null,
) =>
  as(
    db,
    u,
    `select public.save_repertoire('${meeting}','${JSON.stringify(items)}'::jsonb,${playlist ? `'${playlist}'` : "null"},coalesce((public.get_repertoire('${meeting}')->>'version')::integer,0))`,
  );
const current = async () =>
  (
    await db.query<{ songs: string[]; playlist: string | null }>(
      `select coalesce((select array_agg(song_id::text order by position) from public.repertoire_items where meeting_id='${meeting}'),'{}') songs,
              (select playlist_url from public.meeting_repertoire where meeting_id='${meeting}') playlist`,
    )
  ).rows[0];
type Entry = { id: string; previous_items: unknown; undoes_id: string | null };
const entries = async () =>
  (
    await db.query<Entry>(
      `select id,previous_items,undoes_id from private.repertoire_history where meeting_id='${meeting}' order by seq`,
    )
  ).rows;
const undoRep = (u: number | null, entry: string, m = meeting) =>
  as(db, u, `select public.undo_repertoire('${m}','${entry}')`);

beforeAll(async () => {
  db = await createWorld();
  await db.exec(`select set_config('request.jwt.claim.sub','',false);
    insert into public.songs(id,org_id,title,lyrics) values
    ('${s1}','${org}','Uno','x'),('${s2}','${org}','Dos','x'),('${s3}','${org}','Tres','x'),
    ('${foreignSong}','${otherOrg}','Ajena','x')`);
});
afterAll(async () => await db.close());

describe("undo_repertoire", () => {
  it("cannot undo the first tracked save (nothing before it)", async () => {
    await saveRep(U.musicCollab, [row(s1)]);
    const [first] = await entries();
    expect(first.previous_items).toBeNull();
    await expect(undoRep(U.musicCollab, first.id)).rejects.toThrow(
      /Nothing to undo/,
    );
  });

  it("restores the previous list and playlist, and records the undo", async () => {
    await saveRep(U.musicCollab, [row(s1, "G"), row(s2)], playlistA);
    const before = await entries();
    await undoRep(U.musicResp, before.at(-1)!.id);
    expect(await current()).toEqual({ songs: [s1], playlist: null });
    const after = await entries();
    expect(after).toHaveLength(before.length + 1);
    expect(after.at(-1)!.undoes_id).toBe(before.at(-1)!.id);
    const h = (
      await as(
        db,
        U.admin,
        `select public.action_history('${org}',p_source=>'music',p_limit=>100) h`,
      )
    ).rows[0].h.rows as { kind: string; actorId: string }[];
    const undone = h.filter((r) => r.kind === "repertoire_undone");
    expect(undone).toHaveLength(1);
    expect(undone[0].actorId).toBe(id(U.musicResp));
  });

  it("bumps the version so an open editor sees a conflict", async () => {
    const v = (
      await as(
        db,
        U.musicCollab,
        `select public.get_repertoire('${meeting}') r`,
      )
    ).rows[0].r.version;
    await expect(
      as(
        db,
        U.musicCollab,
        `select public.save_repertoire('${meeting}','[]'::jsonb,null,${v - 1})`,
      ),
    ).rejects.toThrow(/version conflict/);
  });

  it("can be undone again (redo) when it is the newest entry", async () => {
    await undoRep(U.musicCollab, (await entries()).at(-1)!.id);
    expect((await current()).songs).toEqual([s1, s2]);
    expect((await current()).playlist).toBe(playlistA);
  });

  it("warns instead of overwriting when the list changed since", async () => {
    await saveRep(U.musicCollab, [row(s3)], playlistB);
    const stale = (await entries()).at(-2)!;
    await expect(undoRep(U.musicCollab, stale.id)).rejects.toThrow(
      /Repertoire changed since/,
    );
    // A change that bypassed the save (e.g. an automatic link) also counts.
    await db.exec(`select set_config('request.jwt.claim.sub','',false);
      insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values('${meeting}','${org}','${s1}',5,'${blockKey}')`);
    await expect(
      undoRep(U.musicCollab, (await entries()).at(-1)!.id),
    ).rejects.toThrow(/Repertoire changed since/);
    await db.exec(
      `delete from public.repertoire_items where meeting_id='${meeting}' and song_id='${s1}'`,
    );
    expect((await current()).songs).toEqual([s3]);
  });

  it("keeps only the last 10 snapshots per meeting", async () => {
    for (let i = 0; i < 12; i++)
      await saveRep(U.musicCollab, [row(i % 2 ? s1 : s2)]);
    expect(await entries()).toHaveLength(10);
  });

  it("is closed to anyone who cannot write Música content", async () => {
    const last = (await entries()).at(-1)!;
    for (const u of [U.mmCollab, U.musicViewer, U.plain, U.soundResp, null])
      await expect(undoRep(u, last.id)).rejects.toThrow();
  });

  it("does not cross organizations", async () => {
    const last = (await entries()).at(-1)!;
    await expect(undoRep(U.foreignResp, last.id, id(301))).rejects.toThrow();
    await expect(undoRep(U.musicCollab, id(999))).rejects.toThrow(
      /Invalid entry/,
    );
  });

  it("lists the entries for Música writers only, with canUndo on the newest", async () => {
    const list = (
      await as(
        db,
        U.musicCollab,
        `select public.list_repertoire_history('${meeting}') r`,
      )
    ).rows[0].r as { id: string; canUndo: boolean }[];
    expect(list).toHaveLength(10);
    expect(list.filter((e) => e.canUndo).length).toBeLessThanOrEqual(1);
    for (const u of [U.mmCollab, U.plain, null])
      await expect(
        as(db, u, `select public.list_repertoire_history('${meeting}')`),
      ).rejects.toThrow();
  });

  it("is blocked once the meeting is closed", async () => {
    const last = (await entries()).at(-1)!;
    await db.exec(
      `select set_config('request.jwt.claim.sub','',false); update public.meetings set status='cancelled' where id='${meeting}'`,
    );
    await expect(undoRep(U.musicCollab, last.id)).rejects.toThrow(
      /Live started/,
    );
    await db.exec(
      `update public.meetings set status='draft' where id='${meeting}'`,
    );
  });

  it("is not callable by anon", async () => {
    const r = await db.query<{ a: boolean }>(
      `select has_function_privilege('anon','public.undo_repertoire(uuid,uuid)','execute') or has_function_privilege('anon','public.list_repertoire_history(uuid)','execute') a`,
    );
    expect(r.rows[0].a).toBe(false);
  });
});

describe("undo_song_chords", () => {
  const chords = (u: number | null, c: string, k: string) =>
    as(db, u, `select public.save_song_chords('${org}','${s1}','${c}','${k}')`);
  const stored = async () =>
    (
      await db.query<{ chords: string; chords_key: string; notes: string }>(
        `select chords,chords_key,notes from public.song_private where song_id='${s1}'`,
      )
    ).rows[0];
  const hist = async () =>
    (
      await db.query<{ id: string; undoes_id: string | null }>(
        `select id,undoes_id from private.song_chords_history where song_id='${s1}' order by seq`,
      )
    ).rows;
  const undoChords = (u: number | null, entry: string, o = org) =>
    as(db, u, `select public.undo_song_chords('${o}','${entry}')`);

  it("restores the previous chords and key, leaving the private note alone", async () => {
    await as(
      db,
      U.musicCollab,
      `select public.save_song_private('${org}','${s1}','[G]Uno','mi nota')`,
    );
    await chords(U.musicCollab, "[G]Uno", "G");
    await chords(U.musicCollab, "[A]Dos", "A");
    const last = (await hist()).at(-1)!;
    await undoChords(U.musicResp, last.id);
    expect(await stored()).toEqual({
      chords: "[G]Uno",
      chords_key: "G",
      notes: "mi nota",
    });
    expect((await hist()).at(-1)!.undoes_id).toBe(last.id);
    const h = (
      await as(
        db,
        U.admin,
        `select public.action_history('${org}',p_source=>'music',p_limit=>100) h`,
      )
    ).rows[0].h.rows as { kind: string }[];
    expect(h.filter((r) => r.kind === "chords_undone")).toHaveLength(1);
  });

  it("only undoes the newest version, and warns when the chords changed since", async () => {
    const all = await hist();
    await expect(undoChords(U.musicCollab, all.at(-2)!.id)).rejects.toThrow(
      /Chords changed since/,
    );
    await chords(U.musicCollab, "[C]Tres", "C");
    await expect(undoChords(U.musicCollab, all.at(-1)!.id)).rejects.toThrow(
      /Chords changed since/,
    );
    expect((await stored()).chords).toBe("[C]Tres");
  });

  it("is closed to anyone who cannot write Música content", async () => {
    const last = (await hist()).at(-1)!;
    for (const u of [U.mmCollab, U.musicViewer, U.plain, null])
      await expect(undoChords(u, last.id)).rejects.toThrow();
    await expect(
      undoChords(U.foreignResp, last.id, otherOrg),
    ).rejects.toThrow();
  });

  it("lists the versions for Música writers only", async () => {
    const list = (
      await as(
        db,
        U.musicCollab,
        `select public.list_song_chords_history('${org}','${s1}') r`,
      )
    ).rows[0].r as { canUndo: boolean }[];
    expect(list[0].canUndo).toBe(true);
    for (const u of [U.mmCollab, U.plain, null])
      await expect(
        as(db, u, `select public.list_song_chords_history('${org}','${s1}')`),
      ).rejects.toThrow();
  });

  it("is closed to the API roles on the history table", async () => {
    await expect(
      as(db, U.admin, "select * from private.song_chords_history"),
    ).rejects.toThrow();
    await expect(
      as(db, U.admin, "select * from private.repertoire_history"),
    ).rejects.toThrow();
  });

  it("save_repertoire refuses anyone outside Música before touching anything", async () => {
    const before = (await entries()).length;
    for (const u of [U.plain, U.musicViewer, U.foreignResp, null])
      await expect(saveRep(u, [row(s1)])).rejects.toThrow(
        u === null ? /permission denied/ : /Forbidden/,
      );
    expect((await entries()).length).toBe(before);
  });
});
