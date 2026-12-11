import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Owner decision (03/12/2026): every team Responsable may read the song
// library, and everyone in Multimedia reads it and loads songs and lyrics.
// Chords, Música's private notes and the repertoire stay Música's.
let w: World;
const song = id(310);
const MM_COLLAB = 14,
  MM_RESP = 15,
  SOUND_COLLAB = 16;
beforeAll(async () => {
  w = await World.create(3);
  await w.save(U.soundResp, null, [
    { team: w.teams.sound, level: "responsible" },
  ]);
  await w.save(MM_COLLAB, null, [
    { team: w.teams.multimedia, level: "collaborator" },
  ]);
  await w.save(MM_RESP, null, [
    { team: w.teams.multimedia, level: "responsible" },
  ]);
  await w.save(SOUND_COLLAB, null, [
    { team: w.teams.sound, level: "collaborator" },
  ]);
  await w.db.exec(`
insert into public.songs(id,org_id,title,artist,lyrics) values('${song}','${org}','Canción ficticia','Autor Ficticio','Letra ficticia');
insert into public.song_private(org_id,song_id,chords,notes) values('${org}','${song}','C G','Nota privada');
`);
});
afterAll(async () => await w.db.close());

const search = async (n: number, o = org) =>
  (await w.as(n, `select id from public.search_song_library('${o}')`)).rows;
const canRead = async (n: number, o = org) =>
  (
    await w.as<{ r: boolean }>(
      n,
      `select public.can_read_song_library('${o}') r`,
    )
  ).rows[0].r;

describe("song library for team Responsables", () => {
  it("lets a Responsable of any team search, read and see the sheet", async () => {
    expect(await canRead(U.soundResp)).toBe(true);
    expect(await search(U.soundResp)).toHaveLength(1);
    const rows = await w.as(U.soundResp, `select id from public.songs`);
    expect(rows.rows).toHaveLength(1);
    const meta = await w.as(
      U.soundResp,
      `select id from public.library_song_meta('${org}',array['${song}']::uuid[])`,
    );
    expect(meta.rows).toHaveLength(1);
  });

  it("does not let them write or read Música's private data", async () => {
    await expect(
      w.as(
        U.soundResp,
        `select public.add_library_song('${org}','Otra','A','music')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    const secret = await w.as(
      U.soundResp,
      `select song_id from public.song_private`,
    );
    expect(secret.rows).toHaveLength(0);
  });

  it("keeps an Integrante of another team out", async () => {
    expect(await canRead(SOUND_COLLAB)).toBe(false);
    expect(await search(SOUND_COLLAB)).toHaveLength(0);
  });

  it.each([
    ["Responsable", MM_RESP],
    ["Integrante", MM_COLLAB],
  ])("lets a Multimedia %s load songs and lyrics", async (label, user) => {
    expect(await canRead(user)).toBe(true);
    const added = (
      await w.as<{ s: string }>(
        user,
        `select public.add_library_song('${org}','De Multimedia ${label}','A','music') s`,
      )
    ).rows[0].s;
    await w.as(
      user,
      `select public.save_song_lyrics('${org}','${added}','Letra nueva')`,
    );
    const row = await w.as<{ lyrics: string }>(
      user,
      `select lyrics from public.songs where id='${added}'`,
    );
    expect(row.rows[0].lyrics).toBe("Letra nueva");
    const similar = await w.as(
      user,
      `select id from public.suggest_library_songs('${org}','De Multimedia')`,
    );
    expect(similar.rows.length).toBeGreaterThan(0);
  });

  it("keeps chords, private notes and music writing away from Multimedia", async () => {
    await expect(
      w.as(
        MM_RESP,
        `select public.save_song_private('${org}','${song}','x','y')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    const secret = await w.as(
      MM_RESP,
      `select song_id from public.song_private`,
    );
    expect(secret.rows).toHaveLength(0);
    const music = await w.as<{ w: boolean }>(
      MM_RESP,
      `select public.can_write_music('${org}') w`,
    );
    expect(music.rows[0].w).toBe(false);
  });

  it("does not let anyone else load lyrics, in this or another organization", async () => {
    for (const user of [U.soundResp, SOUND_COLLAB, U.plain, U.foreignResp])
      await expect(
        w.as(
          user,
          `select public.save_song_lyrics('${org}','${song}','Intrusa')`,
        ),
      ).rejects.toThrow(/Forbidden/);
    await expect(
      w.as(
        MM_RESP,
        `select public.add_library_song('${otherOrg}','Otra','A','music')`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });

  it("never crosses organizations", async () => {
    expect(await canRead(U.soundResp, otherOrg)).toBe(false);
    expect(await search(U.foreignResp)).toHaveLength(0);
  });

  it("is closed to anonymous callers", async () => {
    await expect(
      w.as(null, `select public.can_read_song_library('${org}')`),
    ).rejects.toThrow(/permission denied/);
  });
});

// Ways of losing access, and the doors that must stay shut (permission review
// of 03/12/2026). The state changes are undone inside each case.
describe("song library access limits", () => {
  const rows = async (n: number | null) =>
    (await w.as(n, `select id from public.songs where org_id='${org}'`)).rows;

  it("gives nothing to the pastor, a plain member or another organization", async () => {
    for (const user of [U.pastor, U.plain, U.foreignResp]) {
      expect(await canRead(user)).toBe(false);
      expect(await rows(user)).toHaveLength(0);
      await expect(
        w.as(
          user,
          `select * from public.library_song_meta('${org}',array['${song}']::uuid[])`,
        ),
      ).rejects.toThrow(/Forbidden/);
      await expect(
        w.as(
          user,
          `select * from public.suggest_library_songs('${org}','can')`,
        ),
      ).rejects.toThrow(/Forbidden/);
    }
  });

  it("is closed to anonymous callers everywhere", async () => {
    for (const sql of [
      `select public.can_write_library('${org}')`,
      `select * from public.search_song_library('${org}')`,
      `select public.save_song_lyrics('${org}','${song}','x')`,
    ])
      await expect(w.as(null, sql)).rejects.toThrow(/permission denied/);
  });

  it("lets Multimedia insert and edit song rows and lyrics directly", async () => {
    // Stage 2 of the permissions plan: songs write policies follow is_library_writer.
    await w.as(
      MM_COLLAB,
      `insert into public.songs(org_id,title) values('${org}','Directa')`,
    );
    const updated = await w.as(
      MM_COLLAB,
      `update public.songs set title='Cambiada' where id='${song}' returning id`,
    );
    expect(updated.rows).toHaveLength(1);
    await w.as(
      MM_COLLAB,
      `update public.songs set title='Canción ficticia' where id='${song}'`,
    );
    // Lyrics follow the same rule (guard_song_lyrics asks for is_library_writer).
    await w.as(
      MM_COLLAB,
      `update public.songs set lyrics='Letra ficticia' where id='${song}'`,
    );
  });

  it("drops access when the membership is suspended", async () => {
    const set = (status: string) =>
      w.db.exec(
        `update public.memberships set status='${status}' where org_id='${org}' and user_id in ('${id(MM_COLLAB)}','${id(U.soundResp)}')`,
      );
    await set("suspended");
    try {
      for (const user of [MM_COLLAB, U.soundResp]) {
        expect(await canRead(user)).toBe(false);
        expect(await rows(user)).toHaveLength(0);
      }
    } finally {
      await set("approved");
    }
  });

  it("drops access when the team is inactive", async () => {
    const set = (active: boolean) =>
      w.db.exec(
        `update public.teams set active=${active} where id in ('${w.teams.multimedia}','${w.teams.sound}')`,
      );
    await set(false);
    try {
      for (const user of [MM_COLLAB, MM_RESP, U.soundResp])
        expect(await canRead(user)).toBe(false);
    } finally {
      await set(true);
    }
  });
});
