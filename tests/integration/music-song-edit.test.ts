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

// Report 09/12/2026 (S12): Música (Responsable / Colabora) and Admin edit the
// BPM and the Spotify/YouTube links of a library song through update_song_media;
// the title, the lyrics and the other organization stay out of reach.
let db: Db;
const song = id(900);
const foreignSong = id(901);
const spotify = "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC";
const youtube = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

beforeAll(async () => {
  db = await createWorld();
  // The world leaves a user claim set; seed as the service role (no user) so
  // the lyrics guard trigger does not apply to the fixtures.
  await db.exec(`select set_config('request.jwt.claim.sub','',false);
    insert into public.songs(id,org_id,title,lyrics) values
    ('${song}','${org}','Canción ficticia','Letra original'),
    ('${foreignSong}','${otherOrg}','Canción ajena','Letra ajena')`);
});
afterAll(async () => await db.close());

const edit = (u: number | null, target: string, bpm: string, extra = "") =>
  as(
    db,
    u,
    `select public.update_song_media('${target}',${bpm},${extra || "null,null"})`,
  );
const stored = async (target: string) =>
  (
    await db.query<{
      title: string;
      lyrics: string;
      bpm: number | null;
      spotify_url: string | null;
      youtube_url: string | null;
    }>(
      `select title,lyrics,bpm,spotify_url,youtube_url from public.songs where id='${target}'`,
    )
  ).rows[0];

describe("update_song_media", () => {
  it.each([
    ["Música Responsable", U.musicResp, 90],
    ["Música Colabora", U.musicCollab, 100],
    ["Admin", U.admin, 110],
  ])("works for %s", async (_name, user, bpm) => {
    await edit(user, song, String(bpm), `'${spotify}','${youtube}'`);
    const row = await stored(song);
    expect(row.bpm).toBe(bpm);
    expect(row.spotify_url).toBe(spotify);
    expect(row.youtube_url).toBe(youtube);
  });

  it("does not change the title or the lyrics", async () => {
    await edit(U.musicResp, song, "120", `'${spotify}',null`);
    const row = await stored(song);
    expect([row.title, row.lyrics]).toEqual([
      "Canción ficticia",
      "Letra original",
    ]);
    expect([row.bpm, row.youtube_url]).toEqual([120, null]);
  });

  it("fails for a member without Música, Multimedia included", async () => {
    for (const user of [U.musicViewer, U.mmResp, U.plain, U.soundResp])
      await expect(edit(user, song, "80")).rejects.toThrow(/Forbidden/);
    await expect(edit(null, song, "80")).rejects.toThrow();
    expect((await stored(song)).bpm).toBe(120);
  });

  it("fails for the song of another organization", async () => {
    await expect(edit(U.musicResp, foreignSong, "80")).rejects.toThrow(
      /Forbidden/,
    );
    await expect(edit(U.admin, foreignSong, "80")).rejects.toThrow(/Forbidden/);
    expect((await stored(foreignSong)).bpm).toBeNull();
  });

  it("fails for an unknown song", async () => {
    await expect(edit(U.musicResp, id(999), "80")).rejects.toThrow(/Forbidden/);
  });

  it("rejects a bpm outside 20-300 and keeps the stored one", async () => {
    for (const bpm of ["19", "301", "0", "-5"])
      await expect(edit(U.musicResp, song, bpm)).rejects.toThrow(/Invalid bpm/);
    expect((await stored(song)).bpm).toBe(120);
    await edit(U.musicResp, song, "20");
    expect((await stored(song)).bpm).toBe(20);
    await edit(U.musicResp, song, "300");
    expect((await stored(song)).bpm).toBe(300);
  });
});

describe("update_song_bpm", () => {
  const change = (user: number | null, target: string, bpm: number | null) =>
    as(db, user, `select public.update_song_bpm('${target}',${bpm})`);

  it("edits or clears only the BPM, preserving the current links", async () => {
    await edit(U.admin, song, "120", `'${spotify}','${youtube}'`);
    for (const [user, bpm] of [
      [U.musicResp, 130],
      [U.musicCollab, 140],
      [U.admin, null],
    ] as const) {
      await change(user, song, bpm);
      expect(await stored(song)).toEqual({
        title: "Canción ficticia",
        lyrics: "Letra original",
        bpm,
        spotify_url: spotify,
        youtube_url: youtube,
      });
    }
  });

  it("enforces the same permissions and range as the media editor", async () => {
    for (const user of [U.musicViewer, U.mmResp, U.plain, U.soundResp])
      await expect(change(user, song, 80)).rejects.toThrow(/Forbidden/);
    await expect(change(null, song, 80)).rejects.toThrow(/permission denied/);
    await expect(change(U.admin, foreignSong, 80)).rejects.toThrow(/Forbidden/);
    await expect(change(U.admin, song, 301)).rejects.toThrow(/Invalid bpm/);
  });
});

describe("can_open_material", () => {
  const can = async (user: number | null, target = org) =>
    (await as(db, user, `select public.can_open_material('${target}') as ok`))
      .rows[0].ok;

  it("is true for Multimedia and Admin", async () => {
    expect(await can(U.mmResp)).toBe(true);
    expect(await can(U.mmCollab)).toBe(true);
    expect(await can(U.admin)).toBe(true);
  });

  it("is false for a member outside Multimedia", async () => {
    expect(await can(U.musicResp)).toBe(false);
    expect(await can(U.plain)).toBe(false);
  });

  it("is false for another organization", async () => {
    expect(await can(U.foreignResp)).toBe(false);
    expect(await can(U.mmResp, otherOrg)).toBe(false);
  });
});
