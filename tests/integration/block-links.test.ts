import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  blockKey,
  createWorld,
  foreignMeeting,
  meeting,
} from "../helpers/music-fixture";

// U15 — links (Canva, Drive, files) in block notes by Música, Multimedia and
// Producción. Crono stores the URL only: it never downloads or changes sharing.
let db: Db;
const add = (
  u: number | null,
  url: string,
  label = "Diapositivas",
  m = meeting,
) =>
  as(
    db,
    u,
    `select public.add_block_link('${m}','${blockKey}','${label}','${url}') as id`,
  );
const list = async (u: number | null) =>
  (await as(db, u, `select public.list_block_links('${meeting}') as l`)).rows[0]
    .l as {
    id: string;
    label: string;
    url: string;
    area: string;
  }[];
const CANVA = "https://www.canva.com/design/abc/view";

beforeAll(async () => {
  db = await createWorld(PRODUCTION_CLEANUP);
});
afterAll(async () => await db.close());

describe("adding", () => {
  it("is allowed to Música and Multimedia Responsable/Colabora, Producción and Admin", async () => {
    for (const u of [
      U.musicResp,
      U.musicCollab,
      U.mmResp,
      U.mmCollab,
      U.production,
      U.admin,
    ])
      expect((await add(u, CANVA)).rows[0].id).toBeTruthy();
  });
  it("is refused to Solo ve, other areas, plain members, pastor, foreign and anon", async () => {
    for (const u of [
      U.musicViewer,
      U.soundResp,
      U.assigned,
      U.plain,
      U.pastor,
      U.foreignResp,
      null,
    ])
      await expect(add(u, CANVA)).rejects.toThrow();
    await expect(add(U.musicResp, CANVA, "x", foreignMeeting)).rejects.toThrow(
      /Forbidden/,
    );
  });
  it("accepts only plain https links without credentials or odd schemes", async () => {
    for (const bad of [
      "javascript:alert(1)",
      "http://drive.google.com/file/d/1",
      "https://user:pw@drive.google.com/file/d/1",
      "https://drive.google.com/" + "a".repeat(2100),
      "ftp://x.example/a",
    ])
      await expect(add(U.musicResp, bad)).rejects.toThrow(/Invalid link/);
    await expect(add(U.musicResp, CANVA, "")).rejects.toThrow(/Invalid label/);
    await expect(add(U.musicResp, CANVA, "x".repeat(81))).rejects.toThrow(
      /Invalid label/,
    );
    await add(U.musicResp, "https://drive.google.com/file/d/1AbC/view");
  });
});

describe("reading", () => {
  it("shows Música's links to Música and Producción, Multimedia's to Multimedia and Producción", async () => {
    const urls = async (u: number | null) =>
      (await list(u).catch(() => [])).map((l) => `${l.area}:${l.label}`);
    const mm = await urls(U.mmResp);
    const music = await urls(U.musicCollab);
    const prod = await urls(U.production);
    expect(prod.some((x) => x.startsWith("music:"))).toBe(true);
    expect(prod.some((x) => x.startsWith("multimedia:"))).toBe(true);
    expect(music.every((x) => !x.startsWith("multimedia:"))).toBe(true);
    expect(mm.every((x) => !x.startsWith("music:"))).toBe(true);
    for (const u of [U.soundResp, U.plain, U.musicViewer, U.foreignResp, null])
      expect(await urls(u)).toEqual([]);
  });
  it("keeps the table closed", async () => {
    for (const u of [U.admin, U.mmResp, null])
      await expect(
        as(db, u, `select * from public.block_links`),
      ).rejects.toThrow();
  });
});

describe("removing", () => {
  it("lets the author's area or Producción/Admin remove, nobody else", async () => {
    const id = (await add(U.musicResp, CANVA, "Para borrar")).rows[0]
      .id as string;
    const del = (u: number | null) =>
      as(db, u, `select public.remove_block_link('${id}')`);
    for (const u of [U.mmResp, U.soundResp, U.plain, null])
      await expect(del(u)).rejects.toThrow();
    await del(U.musicCollab);
    expect((await list(U.production)).some((l) => l.id === id)).toBe(false);
  });
});

it("does not remove a link or invalidate preparation after cancellation", async () => {
  const link = (await add(U.production, CANVA, "Conservar al cerrar")).rows[0]
    .id as string;
  const material = (
    await as(db, U.admin, `select public.get_material('${meeting}') as m`)
  ).rows[0].m as { blocks: { blockKey: string; contentVersion: string }[] };
  const shown = material.blocks.find((b) => b.blockKey === blockKey)!;
  await as(
    db,
    U.admin,
    `select public.mark_material_prepared('${meeting}','${blockKey}','${shown.contentVersion}')`,
  );
  await db.exec(
    `update public.meetings set status='cancelled' where id='${meeting}'`,
  );
  await expect(
    as(db, U.production, `select public.remove_block_link('${link}')`),
  ).rejects.toThrow(/closed/i);
  expect(
    (await db.query(`select id from public.block_links where id='${link}'`))
      .rows,
  ).toHaveLength(1);
  expect(
    (
      await db.query<{ state: string }>(
        `select state from public.material_state where meeting_id='${meeting}' and block_key='${blockKey}'`,
      )
    ).rows[0].state,
  ).toBe("prepared");
});
