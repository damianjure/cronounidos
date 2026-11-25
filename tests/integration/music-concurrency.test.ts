import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { afterAll, beforeAll, expect, it } from "vitest";
import {
  as,
  blockKey,
  createWorld,
  meeting,
  org,
  U,
  type Db,
} from "../helpers/music-fixture";
let db: Db;
let first: string, second: string;
const view = async () =>
  (await as(db, U.musicResp, `select public.get_repertoire('${meeting}') as r`))
    .rows[0].r;
const save = (song: string, version: number) =>
  as(
    db,
    U.musicResp,
    `select public.save_repertoire('${meeting}','${JSON.stringify([{ songId: song, blockKey }])}'::jsonb,null,${version})`,
  );
beforeAll(async () => {
  db = await createWorld(PRODUCTION_CLEANUP);
  first = (
    await as(
      db,
      U.musicResp,
      `select public.add_library_song('${org}','Uno','X','music') as id`,
    )
  ).rows[0].id;
  second = (
    await as(
      db,
      U.musicResp,
      `select public.add_library_song('${org}','Dos','X','music') as id`,
    )
  ).rows[0].id;
});
afterAll(async () => db.close());
it("preserves the first writer when two collaborators saw the same version", async () => {
  const seen = await view();
  expect(seen.version).toBe(0);
  await save(first, seen.version);
  await expect(save(second, seen.version)).rejects.toThrow(
    /Repertoire version conflict/,
  );
  const winner = await view();
  expect(winner.version).toBe(1);
  expect(winner.items.map((i: { songId: string }) => i.songId)).toEqual([
    first,
  ]);
  await save(second, winner.version);
  expect((await view()).version).toBe(2);
});
it("does not keep an unversioned public save as a bypass", async () => {
  await expect(
    as(
      db,
      U.musicResp,
      `select public.save_repertoire('${meeting}','[]'::jsonb,null)`,
    ),
  ).rejects.toThrow(/does not exist/);
  await expect(
    as(
      db,
      U.musicResp,
      `select private.save_repertoire('${meeting}','[]'::jsonb,null)`,
    ),
  ).rejects.toThrow(/permission denied/);
});

it("does not mark an unseen lyrics revision prepared", async () => {
  const material = async () =>
    (await as(db, U.mmResp, `select public.get_material('${meeting}') as r`))
      .rows[0].r;
  const seen = (await material()).blocks.find(
    (b: { blockKey: string }) => b.blockKey === blockKey,
  );
  expect(seen.contentVersion).toMatch(/^[0-9a-f]{32}$/);
  await as(
    db,
    U.admin,
    `update public.songs set lyrics='Letra actualizada' where id='${second}'`,
  );
  await expect(
    as(
      db,
      U.mmResp,
      `select public.mark_material_prepared('${meeting}','${blockKey}','${seen.contentVersion}')`,
    ),
  ).rejects.toThrow(/Material version conflict/);
  const fresh = (await material()).blocks.find(
    (b: { blockKey: string }) => b.blockKey === blockKey,
  );
  expect(fresh.state).toBe("new");
  await as(
    db,
    U.mmResp,
    `select public.mark_material_prepared('${meeting}','${blockKey}','${fresh.contentVersion}')`,
  );
  expect(
    (await material()).blocks.find(
      (b: { blockKey: string }) => b.blockKey === blockKey,
    ).state,
  ).toBe("prepared");
});

it("invalidates preparation on a visual link change, not private musical notes", async () => {
  const material = async () =>
    (
      await as(db, U.mmResp, `select public.get_material('${meeting}') as r`)
    ).rows[0].r.blocks.find(
      (b: { blockKey: string }) => b.blockKey === blockKey,
    );
  const seen = await material();
  expect(seen.state).toBe("prepared");
  await as(
    db,
    U.musicResp,
    `select public.save_song_private('${org}','${second}','C G','Nota musical')`,
  );
  expect((await material()).contentVersion).toBe(seen.contentVersion);
  await as(
    db,
    U.production,
    `select public.add_block_link('${meeting}','${blockKey}','Placa','https://example.invalid/placa')`,
  );
  const changed = await material();
  expect(changed.state).toBe("new");
  expect(changed.contentVersion).not.toBe(seen.contentVersion);
  await expect(
    as(
      db,
      U.mmResp,
      `select public.mark_material_prepared('${meeting}','${blockKey}','${seen.contentVersion}')`,
    ),
  ).rejects.toThrow(/version conflict/);
  await expect(
    as(
      db,
      U.mmResp,
      `select public.mark_material_prepared('${meeting}','${blockKey}')`,
    ),
  ).rejects.toThrow(/does not exist/);
});
