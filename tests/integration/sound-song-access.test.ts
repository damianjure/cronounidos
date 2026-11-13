import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E20 T5 (S4): Sonido y Sonido Stream ven las canciones desde la carga, sin
// esperar al compartir. Sonido: nombre, letra, tonalidad, enlaces y cifrados.
// Sonido Stream: letra, tonalidad y enlaces (sin cifrados). Multimedia: nombre,
// letra y enlaces. Las notas privadas de Música no las ve nadie de ellos.
let w: World;
const meeting = id(300),
  song = id(310);
const STREAM = 14,
  MM = 15;
type Item = Record<string, unknown>;
type Rep = { scope: string; items?: Item[] };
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
insert into public.songs(id,org_id,title,artist,lyrics,spotify_url,youtube_url) values('${song}','${org}','Canción ficticia','Autor Ficticio','Letra ficticia de prueba','https://open.spotify.com/track/${"a".repeat(22)}','https://www.youtube.com/watch?v=${"b".repeat(11)}');
insert into public.song_private(org_id,song_id,chords,notes) values('${org}','${song}','C G Am F','Nota interna privada de Música');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key,musical_key) values('${meeting}','${org}','${song}',0,'${id(320)}','D');
`);
});
afterAll(async () => await w.db.close());

const rep = async (n: number | null) =>
  (await w.as<{ r: Rep }>(n, `select public.get_repertoire('${meeting}') r`))
    .rows[0].r;
const first = (r: Rep) => (r.items ?? [])[0] ?? {};

describe("canciones desde la carga", () => {
  it("Sonido ve todo lo musical, incluidos cifrados, sin las notas privadas", async () => {
    const r = await rep(U.soundCollab);
    expect(r.scope).toBe("sound");
    expect(first(r)).toMatchObject({
      title: "Canción ficticia",
      lyrics: "Letra ficticia de prueba",
      key: "D",
      chords: "C G Am F",
    });
    expect(String(first(r).spotifyUrl)).toContain("open.spotify.com");
    expect(JSON.stringify(r)).not.toContain("Nota interna");
  });
  it("Sonido Stream ve letra, tonalidad y enlaces, no cifrados", async () => {
    const r = await rep(STREAM);
    expect(r.scope).toBe("sound_stream");
    expect(first(r)).toMatchObject({
      lyrics: "Letra ficticia de prueba",
      key: "D",
    });
    expect(String(first(r).youtubeUrl)).toContain("youtube.com");
    expect(first(r).chords).toBeUndefined();
    expect(JSON.stringify(r)).not.toMatch(/C G Am F|Nota interna/);
  });
  it("Multimedia ve nombre, letra y enlaces, sin tonalidad ni cifrados", async () => {
    const r = await rep(MM);
    expect(r.scope).toBe("multimedia");
    expect(first(r)).toMatchObject({
      title: "Canción ficticia",
      lyrics: "Letra ficticia de prueba",
    });
    expect(String(first(r).spotifyUrl)).toContain("spotify");
    expect(first(r).key).toBeUndefined();
    expect(JSON.stringify(r)).not.toMatch(/C G Am F|Nota interna/);
  });
  it("Música sigue viendo todo, con notas", async () => {
    const r = await rep(U.musicResp);
    expect(r.scope).toBe("music");
    expect(JSON.stringify(r)).toContain("Nota interna");
  });
  it("las notas privadas siguen cerradas por tabla; un Integrante ajeno y anon no ven nada", async () => {
    for (const n of [U.soundCollab, STREAM, MM, U.plain]) {
      expect(
        (await w.as(n, `select * from public.song_private`)).rows,
      ).toHaveLength(0);
    }
    await expect(rep(U.plain)).rejects.toThrow(/Forbidden/);
    await expect(rep(null)).rejects.toThrow(/permission denied|Forbidden/);
  });
});
