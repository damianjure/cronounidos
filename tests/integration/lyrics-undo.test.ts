import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  createWorld,
  id,
  org,
  otherOrg,
} from "../helpers/music-fixture";

// Deshacer letras (10/12/2026, tanda 2): restaura la letra anterior a partir de
// private.song_lyrics_history. Solo lo hace quien hoy puede escribir letras; es
// en sí un cambio registrado; si la letra actual ya no es la que dejó esa
// entrada, avisa en vez de pisar.
let db: Db;
const song = id(900),
  firstSong = id(901),
  foreignSong = id(902);

type Entry = {
  id: string;
  previous_lyrics: string | null;
  new_lyrics: string | null;
  changed_by: string | null;
  undoes_id: string | null;
};
const lyrics = async (s = song) =>
  (
    await db.query<{ lyrics: string | null }>(
      `select lyrics from public.songs where id='${s}'`,
    )
  ).rows[0].lyrics;
const entries = async (s = song) =>
  (
    await db.query<Entry>(
      `select id,previous_lyrics,new_lyrics,changed_by,undoes_id from private.song_lyrics_history where song_id='${s}' order by changed_at,id`,
    )
  ).rows;
const save = (u: number, text: string, s = song) =>
  as(db, u, `select public.save_song_lyrics('${org}','${s}','${text}')`);
const undo = (u: number | null, entry: string, o = org) =>
  as(db, u, `select public.undo_song_lyrics('${o}','${entry}')`);

beforeAll(async () => {
  db = await createWorld();
  await db.exec(`select set_config('request.jwt.claim.sub','',false);
    insert into public.songs(id,org_id,title,lyrics) values
    ('${song}','${org}','Canción ficticia','Letra original'),
    ('${foreignSong}','${otherOrg}','Canción ajena','Letra ajena');
    insert into public.songs(id,org_id,title) values('${firstSong}','${org}','Sin letra')`);
});
afterAll(async () => await db.close());

describe("undo_song_lyrics", () => {
  it("restores the previous lyrics and records the undo as a change", async () => {
    await save(U.musicCollab, "Letra corregida");
    const [fix] = await entries();
    await undo(U.mmCollab, fix.id);
    expect(await lyrics()).toBe("Letra original");
    const all = await entries();
    expect(all).toHaveLength(2);
    expect(all[1]).toMatchObject({
      previous_lyrics: "Letra corregida",
      new_lyrics: "Letra original",
      changed_by: id(U.mmCollab),
      undoes_id: fix.id,
    });
    expect(all[0].undoes_id).toBeNull();
  });

  it("shows up in the Historial as «lyrics_undone» with its author", async () => {
    const rows = (
      await as(
        db,
        U.admin,
        `select public.action_history('${org}',p_source=>'lyrics',p_limit=>50) h`,
      )
    ).rows[0].h.rows as { kind: string; actorId: string }[];
    expect(rows.map((r) => r.kind).sort()).toEqual([
      "lyrics_changed",
      "lyrics_undone",
    ]);
    expect(rows.find((r) => r.kind === "lyrics_undone")!.actorId).toBe(
      id(U.mmCollab),
    );
  });

  it("works for Música Responsable and Admin too, and can be undone again", async () => {
    const last = (await entries()).at(-1)!; // the undo: Letra corregida -> original
    await undo(U.musicResp, last.id);
    expect(await lyrics()).toBe("Letra corregida");
    const redo = (await entries()).at(-1)!;
    await undo(U.admin, redo.id);
    expect(await lyrics()).toBe("Letra original");
  });

  it("warns instead of overwriting when the lyrics changed since that entry", async () => {
    await save(U.musicCollab, "Primera");
    const [stale] = (await entries()).slice(-1);
    await save(U.musicCollab, "Segunda");
    const before = (await entries()).length;
    await expect(undo(U.musicCollab, stale.id)).rejects.toThrow(
      /Lyrics changed since/,
    );
    expect(await lyrics()).toBe("Segunda");
    expect(await entries()).toHaveLength(before);
  });

  it("only undoes the newest entry, even when an older one left the same text", async () => {
    await save(U.musicCollab, "A1");
    await save(U.musicCollab, "B1");
    await save(U.musicCollab, "A1b");
    // Back to the text an older entry left: A1 -> B1 -> A1 (same text twice).
    await save(U.musicCollab, "B1");
    await save(U.musicCollab, "A1");
    const all = await entries();
    const older = all.find((e) => e.new_lyrics === "A1")!;
    expect(older.id).not.toBe(all.at(-1)!.id);
    await expect(undo(U.musicCollab, older.id)).rejects.toThrow(
      /Lyrics changed since/,
    );
    expect(await lyrics()).toBe("A1");
  });

  it("undoes the first lyrics back to none", async () => {
    await save(U.musicCollab, "Primera letra", firstSong);
    const [first] = await entries(firstSong);
    expect(first.previous_lyrics).toBeNull();
    await undo(U.musicCollab, first.id);
    expect(await lyrics(firstSong)).toBeNull();
  });

  it("is closed to anyone who cannot write lyrics", async () => {
    await save(U.musicCollab, "Para probar");
    const entry = (await entries()).at(-1)!;
    for (const u of [U.musicViewer, U.plain, U.soundResp, U.pastor, null])
      await expect(undo(u, entry.id)).rejects.toThrow();
    expect(await lyrics()).toBe("Para probar");
  });

  it("does not cross organizations", async () => {
    const entry = (await entries()).at(-1)!;
    await expect(undo(U.foreignResp, entry.id, otherOrg)).rejects.toThrow(
      /Invalid entry|Forbidden/,
    );
    await expect(undo(U.musicCollab, entry.id, otherOrg)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(undo(U.musicCollab, id(999))).rejects.toThrow(/Invalid entry/);
    expect(await lyrics()).toBe("Para probar");
  });

  it("is not callable by anon", async () => {
    const r = await db.query<{ a: boolean }>(
      `select has_function_privilege('anon','public.undo_song_lyrics(uuid,uuid)','execute') a`,
    );
    expect(r.rows[0].a).toBe(false);
  });
});

describe("list_song_lyrics_history", () => {
  it("lists the entries for a library writer, newest first, with who and whether they can be undone", async () => {
    const list = (
      await as(
        db,
        U.mmCollab,
        `select public.list_song_lyrics_history('${org}','${song}') r`,
      )
    ).rows[0].r as { id: string; canUndo: boolean; actorName: string | null }[];
    expect(list.length).toBeGreaterThan(3);
    expect(list.filter((e) => e.canUndo)).toHaveLength(1);
    expect(list[0].canUndo).toBe(true);
  });

  it("is closed to anyone who cannot write lyrics", async () => {
    for (const u of [U.musicViewer, U.plain, U.soundResp, null])
      await expect(
        as(db, u, `select public.list_song_lyrics_history('${org}','${song}')`),
      ).rejects.toThrow();
  });

  it("does not cross organizations and is not callable by anon", async () => {
    await expect(
      as(
        db,
        U.musicCollab,
        `select public.list_song_lyrics_history('${org}','${foreignSong}')`,
      ),
    ).rejects.toThrow(/Invalid song/);
    await expect(
      as(
        db,
        U.musicCollab,
        `select public.list_song_lyrics_history('${otherOrg}','${foreignSong}')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    const r = await db.query<{ a: boolean }>(
      `select has_function_privilege('anon','public.list_song_lyrics_history(uuid,uuid,integer)','execute') a`,
    );
    expect(r.rows[0].a).toBe(false);
  });
});
