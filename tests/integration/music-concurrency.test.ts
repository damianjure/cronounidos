import { afterAll, beforeAll, expect, it } from "vitest";
import { as, blockKey, createWorld, meeting, org, U, type Db } from "../helpers/music-fixture";
let db: Db;
let first: string, second: string;
const view = async () => (await as(db, U.musicResp, `select public.get_repertoire('${meeting}') as r`)).rows[0].r;
const save = (song: string, version: number) => as(db, U.musicResp,
  `select public.save_repertoire('${meeting}','${JSON.stringify([{ songId: song, blockKey }])}'::jsonb,null,${version})`);
beforeAll(async () => {
  db = await createWorld();
  first = (await as(db,U.musicResp,`select public.add_library_song('${org}','Uno','X','music') as id`)).rows[0].id;
  second = (await as(db,U.musicResp,`select public.add_library_song('${org}','Dos','X','music') as id`)).rows[0].id;
});
afterAll(async () => db.close());
it("preserves the first writer when two collaborators saw the same version", async () => {
  const seen = await view();
  expect(seen.version).toBe(0);
  await save(first, seen.version);
  await expect(save(second, seen.version)).rejects.toThrow(/Repertoire version conflict/);
  const winner = await view();
  expect(winner.version).toBe(1);
  expect(winner.items.map((i: {songId: string}) => i.songId)).toEqual([first]);
  await save(second, winner.version);
  expect((await view()).version).toBe(2);
});
it("does not keep an unversioned public save as a bypass", async () => {
  await expect(as(db,U.musicResp,`select public.save_repertoire('${meeting}','[]'::jsonb,null)`)).rejects.toThrow(/does not exist/);
  await expect(as(db,U.musicResp,`select private.save_repertoire('${meeting}','[]'::jsonb,null)`)).rejects.toThrow(/permission denied/);
});
