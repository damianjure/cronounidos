import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Permissions plan, stage 2 (owner decision 10/12/2026): whoever loads songs
// (private.is_library_writer) creates and edits them; only the Música
// Responsable and Admin delete. The Integrante de Programa no longer writes
// the library through plan. Fictitious data.
let w: World;
const MM_COLLAB = 14;
let n = 0;
const newSong = async (o = org) => {
  const sid = id(900 + ++n);
  await w.db.exec(
    `insert into public.songs(id,org_id,title) values('${sid}','${o}','Canción ${n}')`,
  );
  return sid;
};
const title = async (sid: string) =>
  (
    await w.db.query<{ title: string }>(
      `select title from public.songs where id='${sid}'`,
    )
  ).rows[0]?.title;
const update = async (user: number, sid: string) =>
  (
    await w.as(
      user,
      `update public.songs set title='Hack' where id='${sid}' returning id`,
    )
  ).rows.length;
const remove = async (user: number, sid: string) =>
  (await w.as(user, `delete from public.songs where id='${sid}' returning id`))
    .rows.length;
const insert = (user: number, o = org) =>
  w.as(
    user,
    `insert into public.songs(org_id,title) values('${o}','Nueva ${++n}') returning id`,
  );
const canDelete = async (user: number) =>
  (
    await w.as<{ r: boolean }>(
      user,
      `select public.can_delete_song('${org}') r`,
    )
  ).rows[0].r;

beforeAll(async () => {
  w = await World.create(1);
  await w.save(U.programCollab, null, [
    { team: w.teams.program, level: "collaborator" },
  ]);
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.musicCollab, null, [
    { team: w.teams.music, level: "collaborator" },
  ]);
  await w.save(MM_COLLAB, null, [
    { team: w.teams.multimedia, level: "collaborator" },
  ]);
});
afterAll(async () => await w.db.close());

describe("songs: Integrante de Programa does not write the library", () => {
  for (const [name, user] of [
    ["Integrante de Programa", U.programCollab],
    ["Responsable de Programa", U.programResp],
  ] as const) {
    it(`${name} cannot update, insert or delete`, async () => {
      const s = await newSong();
      expect(await update(user, s)).toBe(0);
      expect(await title(s)).not.toBe("Hack");
      await expect(insert(user)).rejects.toThrow();
      expect(await remove(user, s)).toBe(0);
      expect(await title(s)).toBeDefined();
    });
  }
});

describe("songs: library writers create and edit", () => {
  for (const [name, user] of [
    ["Admin", U.admin],
    ["Responsable de Música", U.musicResp],
    ["Integrante de Música", U.musicCollab],
    ["Multimedia", MM_COLLAB],
  ] as const) {
    it(`${name} inserts and updates`, async () => {
      expect((await insert(user)).rows.length).toBe(1);
      const s = await newSong();
      expect(await update(user, s)).toBe(1);
      expect(await title(s)).toBe("Hack");
    });
  }
  it("a writer cannot insert into another org", async () => {
    await expect(insert(U.musicResp, otherOrg)).rejects.toThrow();
  });
});

describe("songs: only Responsable de Música and Admin delete", () => {
  it("Responsable de Música and Admin delete", async () => {
    expect(await remove(U.musicResp, await newSong())).toBe(1);
    expect(await remove(U.admin, await newSong())).toBe(1);
  });
  for (const [name, user] of [
    ["Integrante de Música", U.musicCollab],
    ["Multimedia", MM_COLLAB],
    ["Responsable de Sonido", U.soundResp],
    ["Pastor", U.pastor],
    ["Integrante sin equipo", U.plain],
  ] as const) {
    it(`${name} cannot delete`, async () => {
      const s = await newSong();
      expect(await remove(user, s)).toBe(0);
      expect(await title(s)).toBeDefined();
    });
  }
  it("can_delete_song mirrors the delete rule", async () => {
    expect(await canDelete(U.musicResp)).toBe(true);
    expect(await canDelete(U.admin)).toBe(true);
    expect(await canDelete(U.musicCollab)).toBe(false);
    expect(await canDelete(U.programCollab)).toBe(false);
    expect(await canDelete(U.programResp)).toBe(false);
  });
});
