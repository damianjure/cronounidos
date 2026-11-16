import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// MC-7 — /repertorio counts songs through repertoire_song_counts instead of
// pulling the whole repertoire of each meeting. It must agree with
// get_repertoire for every kind of caller, because it runs that function.
// MC-10 — song_last_played accepts the ids of the songs on screen.
let w: World;
const meeting = id(300),
  song = id(310),
  other = id(311),
  STREAM = 14,
  MM = 15;
type Counts = {
  meeting_id: string;
  scope: string;
  shared: boolean | null;
  songs: number | null;
};
beforeAll(async () => {
  w = await World.create(2);
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: w.teams.sound, level: "collaborator" },
  ]);
  await w.save(STREAM, null, [
    { team: w.teams.sound_stream, level: "collaborator" },
  ]);
  await w.save(MM, null, [{ team: w.teams.multimedia, level: "collaborator" }]);
  await w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo ficticio',current_date+5,'10:00');
insert into public.songs(id,org_id,title,artist,lyrics) values('${song}','${org}','Canción A','Autor','Letra A'),('${other}','${org}','Canción B','Autor','Letra B');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key,musical_key) values('${meeting}','${org}','${song}',0,'${id(320)}','D'),('${meeting}','${org}','${other}',1,'${id(320)}','E');
`);
});
afterAll(async () => await w.db.close());

const counts = async (n: number | null, ids = [meeting]) =>
  (
    await w.as<Counts>(
      n,
      `select * from public.repertoire_song_counts('{${ids.join(",")}}'::uuid[])`,
    )
  ).rows;

describe("repertoire_song_counts", () => {
  it("counts the same songs get_repertoire shows to each area", async () => {
    for (const [u, scope] of [
      [U.musicResp, "music"],
      [U.soundCollab, "sound"],
      [STREAM, "sound_stream"],
      [MM, "multimedia"],
    ] as const) {
      const rows = await counts(u);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ meeting_id: meeting, scope, songs: 2 });
    }
  });
  it("leaves out meetings the caller cannot read, and refuses anon", async () => {
    expect(await counts(U.musicResp, [id(999)])).toEqual([]);
    await expect(counts(null)).rejects.toThrow();
  });
  it("gives nothing to another organization or a member without audience, and keeps the readable ones of a mixed list", async () => {
    expect(await counts(U.foreignResp)).toEqual([]);
    expect(await counts(U.plain)).toEqual([]);
    const mixed = await counts(U.musicResp, [id(999), meeting]);
    expect(mixed.map((r) => r.meeting_id)).toEqual([meeting]);
    expect(
      (
        await w.as<{ ok: boolean }>(
          U.admin,
          "select has_function_privilege('anon','public.repertoire_song_counts(uuid[])','execute') ok",
        )
      ).rows[0].ok,
    ).toBe(false);
  });
  it("returns no lyrics, chords or notes: only the four count columns", async () => {
    const rows = await counts(U.musicResp);
    expect(Object.keys(rows[0]).sort()).toEqual([
      "meeting_id",
      "scope",
      "shared",
      "songs",
    ]);
  });
});

describe("song_last_played with ids", () => {
  it("still answers the one-argument call and narrows with p_ids", async () => {
    await w.db.exec(`
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
 values('${id(330)}','${org}','${meeting}',1,'${id(U.admin)}',now()-interval '2 days','Pasada',current_date-2,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${id(331)}','${org}','${id(330)}',0,'Alabanza',600,'${id(332)}');
insert into public.block_songs(org_id,block_id,song_id,sort_order) values('${org}','${id(331)}','${song}',0),('${org}','${id(331)}','${other}',1);
update public.meeting_revisions set published_at=now() where id='${id(330)}';
update public.meetings set published_revision_id='${id(330)}', status='published' where id='${meeting}';`);
    const all = await w.as<{ song_id: string }>(
      U.admin,
      `select song_id from public.song_last_played('${org}')`,
    );
    expect(all.rows.map((r) => r.song_id).sort()).toEqual([song, other].sort());
    const one = await w.as<{ song_id: string }>(
      U.admin,
      `select song_id from public.song_last_played('${org}', '{${song}}'::uuid[])`,
    );
    expect(one.rows.map((r) => r.song_id)).toEqual([song]);
  });
});
