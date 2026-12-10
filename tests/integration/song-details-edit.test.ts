import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Owner decision (10/12/2026): whoever loads songs (Música, Multimedia) may also
// fix the title and artist of a song. Removal and lyrics keep their owners.
let w: World;
const song = id(800),
  other = id(801);
const details = (
  by: number | null,
  title: string | null,
  artist: string | null,
) =>
  w.as(
    by,
    `select public.update_song_details('${song}',${title === null ? "null" : `'${title}'`},${artist === null ? "null" : `'${artist}'`})`,
  );
const row = async () =>
  (
    await w.db.query<{
      title: string;
      artist: string | null;
      lyrics: string | null;
      bpm: number | null;
    }>(`select title,artist,lyrics,bpm from public.songs where id='${song}'`)
  ).rows[0];

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: t.multimedia, level: "collaborator" },
  ]);
  await w.save(U.pastor, "consulta", []);
  await w.db.exec(
    `insert into public.songs(id,org_id,title,artist,lyrics,bpm) values('${song}','${org}','Cancion con eror','Artista','Letra uno',70),('${other}','${org}','Otra cancion','Otro artista','Letra dos',80)`,
  );
});
afterAll(async () => await w.db.close());

describe("quién corrige título y artista", () => {
  it("lo hacen Música, Multimedia y Administración", async () => {
    let n = 0;
    for (const by of [
      U.musicResp,
      U.musicCollab,
      U.soundResp,
      U.soundCollab,
      U.admin,
    ]) {
      n += 1;
      await details(by, `Canción ${n}`, `Artista ${n}`);
      expect(await row()).toMatchObject({
        title: `Canción ${n}`,
        artist: `Artista ${n}`,
      });
    }
  });

  it("no lo hacen quien no carga canciones ni sin sesión", async () => {
    for (const by of [U.plain, U.pastor, U.viewer, U.programCollab, null])
      await expect(details(by, "Intruso", null)).rejects.toThrow(
        /Forbidden|permission denied/,
      );
    expect((await row()).title).toBe("Canción 5");
  });

  it("toca solo título y artista: letra y BPM quedan, y borrar es del Responsable de Música y Admin", async () => {
    await details(U.musicCollab, "Título nuevo", null);
    expect(await row()).toMatchObject({
      title: "Título nuevo",
      artist: null,
      lyrics: "Letra uno",
      bpm: 70,
    });
    const del = await w
      .as(U.musicCollab, `delete from public.songs where id='${song}'`)
      .catch(() => ({ affectedRows: 0 }));
    expect(del.affectedRows ?? 0).toBe(0);
    expect(await row()).toBeTruthy();
  });
});

describe("validaciones, como el alta", () => {
  it("título de 1 a 200, artista hasta 200, sin duplicar otra canción activa", async () => {
    await expect(details(U.musicResp, "   ", null)).rejects.toThrow(
      /Invalid title/,
    );
    await expect(details(U.musicResp, "x".repeat(201), null)).rejects.toThrow(
      /Invalid title/,
    );
    await expect(
      details(U.musicResp, "Título", "y".repeat(201)),
    ).rejects.toThrow(/Invalid artist/);
    await expect(
      details(U.musicResp, "OTRA cancion", "otro  artista"),
    ).rejects.toThrow(/Duplicate song/);
    await details(U.musicResp, "  Título  limpio ", "  ");
    expect(await row()).toMatchObject({
      title: "Título  limpio",
      artist: null,
    });
  });

  it("una canción inexistente o de otra organización da Forbidden", async () => {
    await expect(
      w.as(
        U.musicResp,
        `select public.update_song_details('${id(899)}','X',null)`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });
  it("una canción real de otra organización da Forbidden y no cambia; un título igual allá no cuenta como duplicado", async () => {
    const foreign = id(802);
    await w.db.exec(
      `insert into public.songs(id,org_id,title,artist) values('${foreign}','${otherOrg}','Canción ajena','Otro'),('${id(803)}','${otherOrg}','Título único','Artista')`,
    );
    await expect(
      w.as(
        U.musicResp,
        `select public.update_song_details('${foreign}','Cambiada',null)`,
      ),
    ).rejects.toThrow(/Forbidden/);
    const r = await w.db.query<{ title: string }>(
      `select title from public.songs where id='${foreign}'`,
    );
    expect(r.rows[0].title).toBe("Canción ajena");
    await details(U.musicResp, "Título único", "Artista");
    expect((await row()).title).toBe("Título único");
  });
});
