import { afterAll, beforeAll, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Owner decision (14/12/2026): the song tag can be changed after adding it, and
// the setlist saves only the internal note, never the chords.
let w: World;
const song = id(820),
  foreign = id(821);
const tag = (by: number | null, value: string, target = song) =>
  w.as(by, `select public.update_song_tag('${target}','${value}')`);
const note = (by: number | null, text: string, target = song) =>
  w.as(by, `select public.save_song_note('${org}','${target}','${text}')`);
const current = async () =>
  (
    await w.db.query<{ area_tag: string }>(
      `select area_tag from public.songs where id='${song}'`,
    )
  ).rows[0].area_tag;
const secret = async () =>
  (
    await w.db.query<{
      chords: string | null;
      chords_key: string | null;
      notes: string | null;
    }>(
      `select chords,chords_key,notes from public.song_private where song_id='${song}'`,
    )
  ).rows[0];

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.soundCollab, null, [
    { team: t.multimedia, level: "collaborator" },
  ]);
  await w.db.exec(
    `insert into public.songs(id,org_id,title) values('${song}','${org}','Canción'),('${foreign}','${otherOrg}','Ajena');
     insert into public.song_private(org_id,song_id,chords,chords_key) values('${org}','${song}','[C] [G]','C')`,
  );
});
afterAll(async () => await w.db.close());

it("la etiqueta la cambia quien carga canciones, y nadie más", async () => {
  await tag(U.musicResp, "choir");
  expect(await current()).toBe("choir");
  await tag(U.soundCollab, "both");
  expect(await current()).toBe("both");
  for (const by of [U.plain, U.programCollab, null])
    await expect(tag(by, "music")).rejects.toThrow(
      /Forbidden|permission denied/,
    );
  await expect(tag(U.musicResp, "otra")).rejects.toThrow(/Invalid tag/);
  await expect(tag(U.musicResp, "music", foreign)).rejects.toThrow(/Forbidden/);
  expect(await current()).toBe("both");
});

it("la nota se guarda sin tocar el cifrado ni su tono", async () => {
  await note(U.musicResp, "Entra la voz sola");
  expect(await secret()).toEqual({
    chords: "[C] [G]",
    chords_key: "C",
    notes: "Entra la voz sola",
  });
  for (const by of [U.soundCollab, U.programCollab, null])
    await expect(note(by, "x")).rejects.toThrow(/Forbidden|permission denied/);
  await expect(note(U.musicResp, "x", foreign)).rejects.toThrow(/Invalid song/);
});
