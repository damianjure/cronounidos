import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  blockKey,
  block2Key,
  createWorld,
  id,
  meeting,
  org,
} from "../helpers/music-fixture";

// U9 — Multimedia «Material» per block with a Nuevo/Preparado state. A relevant
// change (song, lyrics, visual material) sets it back to Nuevo with a notice;
// private music notes never do. Producción sees the state.
let db: Db;
let s1: string, s2: string;
const items = (...x: object[]) => `'${JSON.stringify(x)}'::jsonb`;
const row = (song: string, bk = blockKey) => ({ songId: song, blockKey: bk });
const save = (u: number, its: string) =>
  as(
    db,
    u,
    `select public.save_repertoire('${meeting}',${its},null,coalesce((public.get_repertoire('${meeting}')->>'version')::integer,0))`,
  );
const material = async (u: number | null) =>
  (await as(db, u, `select public.get_material('${meeting}') as m`)).rows[0].m;
const stateOf = async (u: number, bk = blockKey) =>
  (await material(u)).blocks.find(
    (b: { blockKey: string }) => b.blockKey === bk,
  )?.state;
const mark = (u: number | null, bk = blockKey) =>
  as(
    db,
    u,
    `select public.mark_material_prepared('${meeting}','${bk}',(select b->>'contentVersion' from jsonb_array_elements(public.get_material('${meeting}')->'blocks') b where b->>'blockKey'='${bk}'))`,
  );
const mmNotices = async (u: number) =>
  (
    await as(
      db,
      u,
      `select payload_json from public.assignment_notifications where kind='material_new' order by created_at`,
    )
  ).rows.map((r) => r.payload_json);

beforeAll(async () => {
  db = await createWorld(PRODUCTION_CLEANUP);
  const mk = async (t: string) =>
    (
      await as(
        db,
        U.musicResp,
        `select public.add_library_song('${org}','${t}','X','music') as s`,
      )
    ).rows[0].s as string;
  [s1, s2] = [await mk("Uno"), await mk("Dos")];
  await db.exec(`update public.songs set lyrics='Letra 1' where id='${s1}'`);
});
afterAll(async () => await db.close());

describe("who sees the material", () => {
  it("shows Multimedia and Producción/Admin, and nobody else", async () => {
    await save(U.musicResp, items(row(s1)));
    for (const u of [U.mmResp, U.mmCollab, U.production, U.admin])
      expect((await material(u)).blocks).toBeDefined();
    for (const u of [
      U.soundResp,
      U.assigned,
      U.musicResp,
      U.musicViewer,
      U.pastor,
      U.plain,
      U.foreignResp,
      null,
    ])
      await expect(material(u)).rejects.toThrow();
  });
  it("lists song + lyrics per block and never chords or notes", async () => {
    await as(
      db,
      U.musicResp,
      `select public.save_song_private('${org}','${s1}','C G','privado')`,
    );
    const m = await material(U.mmResp);
    const b = m.blocks.find(
      (x: { blockKey: string }) => x.blockKey === blockKey,
    );
    expect(b.name).toBe("Alabanza");
    expect(b.songs).toEqual([{ songId: s1, title: "Uno", lyrics: "Letra 1" }]);
    expect(JSON.stringify(m)).not.toMatch(/C G|privado|chords/);
  });
});

describe("state Nuevo / Preparado", () => {
  it("starts as Nuevo with one notice to Multimedia", async () => {
    expect(await stateOf(U.mmResp)).toBe("new");
    expect(await stateOf(U.production)).toBe("new");
    const n = await mmNotices(U.mmResp);
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ activity: "Alabanza" });
    expect(await mmNotices(U.mmCollab)).toHaveLength(1);
    expect(await mmNotices(U.musicResp)).toHaveLength(0);
    expect(await mmNotices(U.production)).toHaveLength(0);
  });
  it("is marked by Multimedia only", async () => {
    for (const u of [U.production, U.soundResp, U.musicResp, U.plain, null])
      await expect(mark(u)).rejects.toThrow();
    await mark(U.mmCollab);
    expect(await stateOf(U.production)).toBe("prepared");
    const b = (await material(U.production)).blocks.find(
      (x: { blockKey: string }) => x.blockKey === blockKey,
    );
    expect(b.preparedBy).toBeTruthy();
  });
  it("stays Preparado when only chords, notes or keys change", async () => {
    await as(
      db,
      U.musicResp,
      `select public.save_song_private('${org}','${s1}','D A','otro privado')`,
    );
    await save(
      U.musicResp,
      `'${JSON.stringify([{ ...row(s1), key: "E" }])}'::jsonb`,
    );
    expect(await stateOf(U.mmResp)).toBe("prepared");
    expect(await mmNotices(U.mmResp)).toHaveLength(1);
  });
  it("goes back to Nuevo with a notice when a song is added", async () => {
    await save(U.musicResp, items(row(s1), row(s2)));
    expect(await stateOf(U.mmResp)).toBe("new");
    expect(await mmNotices(U.mmResp)).toHaveLength(2);
    await mark(U.mmResp);
  });
  it("goes back to Nuevo when lyrics change in the library", async () => {
    await db.exec(
      `select set_config('request.jwt.claim.sub','',false);update public.songs set lyrics='Letra 1 corregida' where id='${s1}'`,
    );
    expect(await stateOf(U.mmResp)).toBe("new");
    expect(await mmNotices(U.mmResp)).toHaveLength(3);
    await mark(U.mmResp);
    await db.exec(
      `select set_config('request.jwt.claim.sub','',false);update public.songs set lyrics='Letra 1 corregida' where id='${s1}'`,
    );
    expect(await stateOf(U.mmResp)).toBe("prepared");
  });
  it("does not notify again while it is already Nuevo", async () => {
    await save(U.musicResp, items(row(s1)));
    await save(U.musicResp, items(row(s2)));
    expect(await mmNotices(U.mmResp)).toHaveLength(4);
  });
  it("is frozen once the live starts", async () => {
    await db.exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version) select '${meeting}','${org}',id,'running',now(),1 from public.meeting_revisions where meeting_id='${meeting}' limit 1`,
    );
    await expect(mark(U.mmResp)).rejects.toThrow(/Live started/);
    await db.exec(
      `delete from public.meeting_live_state where meeting_id='${meeting}'`,
    );
  });
});

describe("song and lyrics handed over by groups or specials (S9)", () => {
  const add = (u: number | null, bk = block2Key) =>
    as(
      db,
      u,
      `select public.add_material_note('${meeting}','${bk}','Especial','Letra del especial') as n`,
    );
  it("can be loaded by Producción, Admin or whoever is assigned to that block", async () => {
    for (const u of [U.production, U.admin, U.assigned]) {
      if (u === U.assigned) {
        const r = await add(u, blockKey);
        expect(r.rows[0].n).toBeTruthy();
      } else expect((await add(u)).rows[0].n).toBeTruthy();
    }
  });
  it("is refused to everyone else, including Música and other blocks of an assigned person", async () => {
    for (const u of [
      U.musicResp,
      U.musicCollab,
      U.soundResp,
      U.mmResp,
      U.plain,
      U.pastor,
      null,
    ])
      await expect(add(u)).rejects.toThrow();
    await expect(add(U.assigned, block2Key)).rejects.toThrow(/Forbidden/);
  });
  it("shows up in Multimedia's block and resets it to Nuevo", async () => {
    const m = await material(U.mmResp);
    const b = m.blocks.find(
      (x: { blockKey: string }) => x.blockKey === block2Key,
    );
    expect(b.notes.map((n: { title: string }) => n.title)).toContain(
      "Especial",
    );
    expect(b.state).toBe("new");
  });
  it("validates text length", async () => {
    await expect(
      as(
        db,
        U.production,
        `select public.add_material_note('${meeting}','${block2Key}','','x')`,
      ),
    ).rejects.toThrow(/Invalid/);
  });
});

describe("hardening", () => {
  it("keeps the tables closed to every API role", async () => {
    for (const t of ["material_state", "material_notes"])
      for (const u of [U.mmResp, U.production, U.admin, null])
        await expect(as(db, u, `select * from public.${t}`)).rejects.toThrow();
    expect(id(1)).toBeTruthy();
  });
});
