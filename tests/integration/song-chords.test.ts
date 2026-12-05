import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// 7.4 🔒 · «Acordes por canción con transponer» (DECISIONS 25/11/2026): los
// acordes se guardan una vez en la canción y cada reunión elige solo el tono.
// La migración es aditiva y no mueve datos: los acordes siguen en
// public.song_private con sus políticas (hoy solo Música y Admin los ven) y el
// tono de cada reunión sigue en repertoire_items.musical_key.
let w: World;
let song: string;
const meeting = id(300),
  rev = id(310),
  block = id(320),
  blockKey = id(321),
  person = id(330);
const STREAM = 14,
  MM = 15,
  MM_RESP = 16;

const chart = [
  "# Intro",
  "[C] [G] [Am] [F]",
  "# Verso 1",
  "[C]Cuán grande es [G]Él",
].join("\n");
const sql = (value: string) => `'${value.replaceAll("'", "''")}'`;
const save = (
  u: number | null,
  pSong: string,
  chords: string,
  key: string | null,
) =>
  w.as(
    u,
    `select public.save_song_chords('${org}','${pSong}',${sql(chords)},${key === null ? "null" : `'${key}'`})`,
  );
const read = (u: number | null, pSong: string) =>
  w.as<{ chords: string | null; chords_key: string | null }>(
    u,
    `select chords,chords_key from public.song_private where song_id='${pSong}'`,
  );
const item = (key: string | null = "D") => ({
  songId: song,
  blockKey,
  ...(key === null ? {} : { key }),
});
const saveRepertoire = (u: number | null, its: object[]) =>
  w.as(
    u,
    `select public.save_repertoire('${meeting}','${JSON.stringify(its)}'::jsonb,null,
      coalesce((public.get_repertoire('${meeting}')->>'version')::integer,0))`,
  );
const view = async (u: number | null) =>
  (
    await w.as<{ r: Record<string, any> }>( // eslint-disable-line @typescript-eslint/no-explicit-any
      u,
      `select public.get_repertoire('${meeting}') as r`,
    )
  ).rows[0].r;

beforeAll(async () => {
  w = await World.create(MM_RESP - 13);
  const area = (u: number, team: string, level: string) =>
    w.save(u, null, [{ team: w.teams[team], level }]);
  await area(U.musicResp, "music", "responsible");
  await area(U.musicCollab, "music", "collaborator");
  await area(U.soundResp, "sound", "responsible");
  await area(STREAM, "sound_stream", "collaborator");
  await area(MM, "multimedia", "collaborator");
  await area(MM_RESP, "multimedia", "responsible");
  await w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo ficticio',current_date+5,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '5 days','Domingo ficticio',current_date+5,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${block}','${org}','${rev}',0,'Alabanza',1200,'${blockKey}');
insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Persona','Ficticia');
update public.profiles set org_id='${org}',person_id='${person}' where user_id='${id(U.plain)}';
insert into public.assignments(org_id,meeting_id,block_id,person_id,team_id,status) values('${org}','${meeting}','${block}','${person}',null,'confirmed');
insert into public.songs(id,org_id,title,artist,lyrics) values('${id(340)}','${org}','Otras','Artista','Letra');`);
  song = (
    await w.as<{ s: string }>(
      U.musicResp,
      `select public.add_library_song('${org}','Cifrado de la reunión','Artista','music') as s`,
    )
  ).rows[0].s;
});
afterAll(async () => await w.db.close());

describe("guardar los acordes de una canción", () => {
  it("Música Responsable, Colabora y Admin guardan una vez con su tono", async () => {
    for (const u of [U.musicResp, U.musicCollab, U.admin]) {
      await save(u, song, chart, "C");
      expect((await read(u, song)).rows[0]).toEqual({
        chords: chart,
        chords_key: "C",
      });
    }
  });

  it("las demás áreas, Solo ve, un miembro sin área y anon no pueden guardar", async () => {
    for (const u of [
      MM,
      MM_RESP,
      U.soundResp,
      U.soundCollab,
      U.pastor,
      U.viewer,
      U.plain,
    ])
      await expect(save(u, song, "[C]Hola", "C")).rejects.toThrow(/Forbidden/);
    await expect(save(null, song, "[C]Hola", "C")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("tampoco pueden leerlos: la ficha de otra área no ve acordes ni tono", async () => {
    for (const u of [
      MM,
      MM_RESP,
      U.soundResp,
      U.soundCollab,
      U.pastor,
      U.viewer,
      U.plain,
    ])
      expect((await read(u, song)).rows).toHaveLength(0);
    await expect(read(null, song)).rejects.toThrow(/permission denied/);
  });

  it("rechaza un tono que no existe y no toca lo guardado", async () => {
    for (const bad of ["H", "Cmaj", "c", "C#m7"])
      await expect(save(U.musicResp, song, "[C]Hola", bad)).rejects.toThrow(
        /Invalid key/,
      );
    expect((await read(U.musicResp, song)).rows[0].chords).toBe(chart);
  });

  it("rechaza corchetes mal cerrados, vacíos o un cifrado vacío", async () => {
    for (const broken of [
      "[C Hola",
      "Hola ]",
      "[]Hola",
      "   ",
      "x".repeat(20001),
    ])
      await expect(save(U.musicResp, song, broken, "C")).rejects.toThrow(
        /Invalid chords/,
      );
    expect((await read(U.musicResp, song)).rows[0].chords).toBe(chart);
  });

  it("no acepta una canción de otra iglesia", async () => {
    const foreign = (
      await w.as<{ s: string }>(
        U.foreignAdmin,
        `select public.add_library_song('${id(101)}','Ajena','X','music') as s`,
      )
    ).rows[0].s;
    await expect(save(U.admin, foreign, "[C]Hola", "C")).rejects.toThrow(
      /Invalid song/,
    );
  });

  it("no pisa la nota interna de Música y `save_song_private` no borra el tono escrito", async () => {
    await save(U.musicResp, song, chart, "C");
    await w.as(
      U.musicResp,
      `select public.save_song_private('${org}','${song}',${sql(chart)},'no subir el tono')`,
    );
    expect((await read(U.musicResp, song)).rows[0]).toEqual({
      chords: chart,
      chords_key: "C",
    });
    // El cifrado de la reunión no pierde la nota; la nota no borra el tono.
    await save(U.musicCollab, song, "[A]Hola", "E");
    await w.as(
      U.musicResp,
      `select public.save_song_private('${org}','${song}','[A]Hola','no subir el tono')`,
    );
    expect(
      (
        await w.as<{
          chords: string | null;
          chords_key: string | null;
          notes: string | null;
        }>(
          U.musicResp,
          `select chords,chords_key,notes from public.song_private where song_id='${song}'`,
        )
      ).rows[0],
    ).toEqual({
      chords: "[A]Hola",
      chords_key: "E",
      notes: "no subir el tono",
    });
  });
});

describe("el tono lo elige la reunión", () => {
  it("se guarda por reunión y canción y vuelve con el cifrado de la canción", async () => {
    await save(U.musicResp, song, chart, "C");
    await saveRepertoire(U.musicResp, [item("D")]);
    const music = await view(U.musicResp);
    expect(music.scope).toBe("music");
    expect(music.items[0]).toMatchObject({
      songId: song,
      key: "D",
      chords: chart,
      chordsKey: "C",
    });
    // Cambiar el tono no cambia el cifrado guardado: la canción se guarda una vez.
    await saveRepertoire(U.musicCollab, [item("Bb")]);
    expect((await view(U.musicResp)).items[0].key).toBe("Bb");
    expect((await read(U.musicResp, song)).rows[0].chords).toBe(chart);
  });

  it("la reunión sin tono elegido queda sin tono, no con uno inventado", async () => {
    await saveRepertoire(U.musicResp, [item(null)]);
    expect((await view(U.musicResp)).items[0].key).toBeNull();
  });

  it("rechaza un tono que no existe en vez de guardarlo", async () => {
    await saveRepertoire(U.musicResp, [item("D")]);
    for (const bad of ["H", "Dmaj", "c"])
      await expect(saveRepertoire(U.musicResp, [item(bad)])).rejects.toThrow(
        /Invalid key/,
      );
    expect((await view(U.musicResp)).items[0].key).toBe("D");
  });

  it("Sonido ve el cifrado y su tono escrito, como ya veía el cifrado", async () => {
    await save(U.musicResp, song, chart, "C");
    await saveRepertoire(U.musicResp, [item("D")]);
    const sound = await view(U.soundResp);
    expect(sound.scope).toBe("sound");
    expect(sound.items[0]).toMatchObject({
      chords: chart,
      chordsKey: "C",
      key: "D",
    });
  });

  it("Multimedia, Stream y la copia compartida nunca reciben acordes ni tono escrito", async () => {
    await saveRepertoire(U.musicResp, [item("D")]);
    const mm = await view(MM);
    expect(mm.scope).toBe("multimedia");
    expect(mm.items[0]).not.toHaveProperty("chords");
    expect(mm.items[0]).not.toHaveProperty("chordsKey");
    const stream = await view(STREAM);
    expect(stream.scope).toBe("sound_stream");
    expect(stream.items[0]).not.toHaveProperty("chords");
    expect(stream.items[0]).not.toHaveProperty("chordsKey");
    await w.as(U.musicResp, `select public.share_repertoire('${meeting}')`);
    const shared = await view(U.plain);
    expect(shared.scope).toBe("shared");
    expect(shared.shared.items[0]).not.toHaveProperty("chords");
    expect(shared.shared.items[0]).not.toHaveProperty("chordsKey");
  });
});

describe("lo que ya funcionaba sigue igual", () => {
  it("la biblioteca la cargan Música y Multimedia, nadie más", async () => {
    for (const u of [U.musicResp, U.musicCollab]) {
      const found = await w.as<{ id: string }>(
        u,
        `select id from public.search_song_library('${org}','Cifrado',1)`,
      );
      expect(found.rows.map((r) => r.id)).toContain(song);
    }
    await expect(
      w.as(
        STREAM,
        `select public.add_library_song('${org}','Otra','X','music')`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });

  it("guardar la letra no toca el cifrado y no la guarda cualquiera", async () => {
    await save(U.musicResp, song, chart, "C");
    await w.as(
      U.musicCollab,
      `select public.save_song_lyrics('${org}','${song}','Letra nueva')`,
    );
    expect((await read(U.musicResp, song)).rows[0].chords).toBe(chart);
    await expect(
      w.as(STREAM, `select public.save_song_lyrics('${org}','${song}','x')`),
    ).rejects.toThrow(/Forbidden/);
  });
});
