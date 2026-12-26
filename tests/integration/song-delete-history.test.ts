import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, createSeededDb, id, ids } from "./support/e20-db";

// T5 (S15): a song with saved lyrics that no meeting uses can be deleted; a
// used song cannot. User 1 is Admin. Fictitious data.
const { org, meeting, ana } = ids;
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
let outcome: ReturnType<typeof actor>["outcome"];
let n = 0;

const newSong = async () => {
  const song = id(950 + ++n);
  await db.exec(
    `insert into public.songs(id,org_id,title,lyrics) values('${song}','${org}','Canción ${n}','Uno')`,
  );
  await as(1, `select public.save_song_lyrics('${org}','${song}','Dos')`);
  return song;
};
const addToSetlist = (song: string) =>
  db.exec(
    `insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values('${meeting}','${org}','${song}',0,'${id(990)}')`,
  );
const remove = (song: string) =>
  outcome(1, `delete from public.songs where id='${song}'`);
const rows = async (table: string, song: string, column = "song_id") =>
  (
    await db.query<{ n: number }>(
      `select count(*)::int n from ${table} where ${column}='${song}'`,
    )
  ).rows[0].n;
const HANGING = [
  "private.song_lyrics_history",
  "private.lyrics_reviews",
  "private.repertoire_lyrics_frozen",
  "public.meeting_song_leads",
];
const left = async (song: string) =>
  Promise.all(HANGING.map((t) => rows(t, song)));

// Everything the meeting leaves behind once the song is taken off its setlist.
const usedOnce = async (song: string) => {
  await addToSetlist(song);
  await as(1, `select public.save_song_lyrics('${org}','${song}','Tres')`);
  await db.exec(
    `insert into private.repertoire_lyrics_frozen(meeting_id,song_id,org_id,lyrics) values('${meeting}','${song}','${org}','Dos');
     insert into public.meeting_song_leads(org_id,meeting_id,song_id,position,person_id) values('${org}','${meeting}','${song}',0,'${ana}')`,
  );
};

beforeAll(async () => {
  db = await createSeededDb();
  ({ as, outcome } = actor(db));
}, 120_000);
afterAll(async () => await db.close());

describe("deleting a song with saved lyrics", () => {
  it("goes through when no meeting uses it, with what hung from it", async () => {
    const song = await newSong();
    await usedOnce(song);
    await db.exec(
      `delete from public.repertoire_items where song_id='${song}'`,
    );
    expect(await left(song)).toEqual([2, 1, 1, 1]);
    expect(await remove(song)).toBe("ALLOWED");
    expect(await rows("public.songs", song, "id")).toBe(0);
    expect(await left(song)).toEqual([0, 0, 0, 0]);
  });

  it("is refused while a setlist has it, and nothing is lost", async () => {
    const song = await newSong();
    await usedOnce(song);
    expect(await remove(song)).toMatch(/repertoire_items/);
    expect(await rows("public.songs", song, "id")).toBe(1);
    expect(await left(song)).toEqual([2, 1, 1, 1]);
    await db.exec(
      `delete from public.repertoire_items where song_id='${song}'`,
    );
  });

  it("is refused while a shared setlist still shows it", async () => {
    const song = await newSong();
    await db.exec(
      `insert into public.repertoire_shared(meeting_id,org_id,version,items) values('${meeting}','${org}',1,'[{"songId":"${song}","position":0}]')`,
    );
    expect(await remove(song)).toMatch(/Song in use/);
    expect(await rows("public.songs", song, "id")).toBe(1);
    await db.exec("delete from public.repertoire_shared");
    expect(await remove(song)).toBe("ALLOWED");
  });

  it("is refused while an activity has it", async () => {
    const song = await newSong();
    await db.exec(
      `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(980)}','${org}','${meeting}',1,'${id(1)}',now()+interval '10 days','Domingo ficticio',current_date+10,'10:00');
       insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds) values('${id(981)}','${org}','${id(980)}',0,'Alabanza',600);
       insert into public.block_songs(org_id,block_id,song_id) values('${org}','${id(981)}','${song}')`,
    );
    expect(await remove(song)).toMatch(/block_songs/);
    expect(await rows("public.songs", song, "id")).toBe(1);
    expect(await left(song)).toEqual([1, 0, 0, 0]);
  });
});
