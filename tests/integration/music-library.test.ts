import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  createWorld,
  foreignMusic,
  id,
  org,
  otherOrg,
} from "../helpers/music-fixture";

// U15 — one library for Coro and Música. Writers: Música Responsable and
// Colabora (and Admin). Never Solo ve, other areas, Multimedia or anon.
let db: Db;
beforeAll(async () => {
  db = await createWorld();
});
afterAll(async () => await db.close());

const add = (u: number | null, title: string, tag = "music", o = org) =>
  as(
    db,
    u,
    `select public.add_library_song('${o}','${title}','Artista','${tag}') as song`,
  );

describe("area_key", () => {
  it("backfills the standard area names", async () => {
    const rows = (
      await db.query<{ name: string; area_key: string }>(
        `select name,area_key from public.teams where org_id='${org}' order by name`,
      )
    ).rows;
    expect(rows.map((r) => r.area_key)).toEqual([
      "multimedia",
      "music",
      "sound",
      "stream",
    ]);
  });
});

describe("area_key for teams named slightly differently", () => {
  it("matches names without accents or capitals and never duplicates a key", async () => {
    const t = (n: number) =>
      `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    await db.exec(`insert into public.organizations(id,name,slug) values('${t(1)}','Variantes','variantes');
      insert into public.teams(id,org_id,name) values('${t(2)}','${t(1)}','musica'),('${t(3)}','${t(1)}',' MULTIMEDIA '),('${t(4)}','${t(1)}','Música')`);
    const rows = (
      await db.query<{ id: string; area_key: string | null }>(
        `select id,area_key from public.teams where org_id='${t(1)}' order by id`,
      )
    ).rows;
    expect(rows.map((r) => r.area_key)).toEqual(["music", "multimedia", null]);
  });
});

describe("who adds songs", () => {
  it("lets Música Responsable, Colabora and Admin add and records who", async () => {
    for (const [u, t] of [
      [U.musicResp, "Grande es Dios"],
      [U.musicCollab, "Cuán grande es Él"],
      [U.admin, "Alabaré"],
    ] as const) {
      const r = await add(u, t);
      const song = r.rows[0].song as string;
      const row = (
        await db.query<{ added_by: string; area_tag: string }>(
          `select added_by,area_tag from public.songs where id='${song}'`,
        )
      ).rows[0];
      expect(row.added_by).toBe(id(u));
      expect(row.area_tag).toBe("music");
    }
  });
  it("rejects Solo ve, other areas, Producción, plain members, anon and foreign orgs", async () => {
    for (const u of [
      U.musicViewer,
      U.soundResp,
      U.production,
      U.pastor,
      U.plain,
      U.foreignResp,
      null,
    ])
      await expect(add(u, "Intruso")).rejects.toThrow(/Forbidden|permission/);
    await expect(
      add(U.musicResp, "Otra org", "music", otherOrg),
    ).rejects.toThrow(/Forbidden/);
  });
  it("accepts only the three tags and bounded titles", async () => {
    for (const tag of ["choir", "both"])
      await add(U.musicResp, `Tag ${tag}`, tag);
    await expect(add(U.musicResp, "Mal tag", "otro")).rejects.toThrow(
      /Invalid tag/,
    );
    await expect(add(U.musicResp, "   ")).rejects.toThrow(/Invalid title/);
    await expect(add(U.musicResp, "x".repeat(201))).rejects.toThrow(
      /Invalid title/,
    );
  });
  it("does not create a duplicate: same normalized title+artist returns the existing song", async () => {
    const a = (await add(U.musicResp, "Santo Espíritu")).rows[0].song;
    const b = (await add(U.musicCollab, " santo espiritu ")).rows[0].song;
    expect(b).toBe(a);
  });
  it("lets the Música collaborator insert directly (songs follow is_library_writer) but not a plain member", async () => {
    await as(
      db,
      U.musicCollab,
      `insert into public.songs(org_id,title) values('${org}','Directa')`,
    );
    await expect(
      as(
        db,
        U.plain,
        `insert into public.songs(org_id,title) values('${org}','Otra directa')`,
      ),
    ).rejects.toThrow();
  });
});

describe("suggestions while typing a title", () => {
  it("suggests matching library songs to Música writers, accent-insensitively, within the org", async () => {
    await as(
      db,
      U.foreignResp,
      `select public.add_library_song('${otherOrg}','Santo Foráneo','X','music')`,
    ).catch(() => undefined);
    const r = await as(
      db,
      U.musicCollab,
      `select title from public.suggest_library_songs('${org}','espiritu')`,
    );
    expect(r.rows.map((x) => x.title)).toContain("Santo Espíritu");
    expect(r.rows.map((x) => x.title)).not.toContain("Santo Foráneo");
  });
  it("is closed to non-writers and short queries return nothing", async () => {
    for (const u of [U.musicViewer, null])
      await expect(
        as(db, u, `select * from public.suggest_library_songs('${org}','san')`),
      ).rejects.toThrow();
    const r = await as(
      db,
      U.musicResp,
      `select * from public.suggest_library_songs('${org}','s')`,
    );
    expect(r.rows).toHaveLength(0);
  });
});

describe("tag and author for the page", () => {
  it("shows the tag and the author's name to Música writers and to read_content holders only", async () => {
    const song = (await add(U.musicResp, "Con autor", "choir")).rows[0].song;
    const meta = (u: number | null) =>
      as(
        db,
        u,
        `select * from public.library_song_meta('${org}', array['${song}']::uuid[])`,
      );
    const r = await meta(U.musicCollab);
    expect(r.rows[0]).toMatchObject({
      area_tag: "choir",
      added_by_name: "Persona N2",
    });
    for (const u of [U.musicViewer, U.plain, null])
      await expect(meta(u)).rejects.toThrow();
    expect(
      (
        await as(
          db,
          U.production,
          `select public.can_write_music('${org}') as w`,
        )
      ).rows[0].w,
    ).toBe(false);
    expect(
      (
        await as(
          db,
          U.musicCollab,
          `select public.can_write_music('${org}') as w`,
        )
      ).rows[0].w,
    ).toBe(true);
  });
});

describe("private chords and notes", () => {
  it("are saved by Música writers and readable only by them and Admin", async () => {
    const song = (await add(U.musicResp, "Con cifrado")).rows[0].song;
    await as(
      db,
      U.musicCollab,
      `select public.save_song_private('${org}','${song}','G D Em C','solo en el puente')`,
    );
    const mine = await as(
      db,
      U.musicResp,
      `select chords,notes from public.song_private where song_id='${song}'`,
    );
    expect(mine.rows[0].chords).toBe("G D Em C");
    for (const u of [U.mmResp, U.production, U.soundResp, U.plain, null]) {
      const r = await as(
        db,
        u,
        `select chords from public.song_private where song_id='${song}'`,
      ).catch(() => ({ rows: [] }));
      expect(r.rows).toHaveLength(0);
    }
    await expect(
      as(
        db,
        U.mmResp,
        `select public.save_song_private('${org}','${song}','x','y')`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });
});

describe("foreign org isolation", () => {
  it("never leaks songs across orgs through the library table", async () => {
    await db.exec(
      `insert into public.songs(org_id,title) values('${otherOrg}','Solo de la otra org')`,
    );
    const r = await as(
      db,
      U.admin,
      `select title from public.songs where title='Solo de la otra org'`,
    );
    expect(r.rows).toHaveLength(0);
    expect(foreignMusic).toBeTruthy();
  });
});

describe("filtering the library by tag", () => {
  const titles = async (tag: string | null) =>
    (
      await as(
        db,
        U.admin,
        `select title from public.search_song_library('${org}','Etiqueta',1,${tag === null ? "null" : `'${tag}'`}) order by title`,
      )
    ).rows.map((r) => r.title as string);
  it("returns only the chosen tag across the whole library, and everything without one", async () => {
    await add(U.admin, "Etiqueta coro", "choir");
    await add(U.admin, "Etiqueta música", "music");
    await add(U.admin, "Etiqueta ambas", "both");
    expect(await titles(null)).toEqual([
      "Etiqueta ambas",
      "Etiqueta coro",
      "Etiqueta música",
    ]);
    expect(await titles("choir")).toEqual(["Etiqueta coro"]);
    expect(await titles("music")).toEqual(["Etiqueta música"]);
    expect(await titles("both")).toEqual(["Etiqueta ambas"]);
    expect(await titles("nope")).toEqual([]);
  });
  it("p_tags includes both-tagged songs, p_lyrics and p_artist narrow the list, and p_tag still means exactly one tag", async () => {
    const q = (args: string) =>
      as(
        db,
        U.admin,
        `select title from public.search_song_library('${org}','Etiqueta',1,${args}) order by title`,
      ).then((r) => r.rows.map((x) => x.title as string));
    expect(await q("null,array['music','both']")).toEqual([
      "Etiqueta ambas",
      "Etiqueta música",
    ]);
    expect(await q("null,array['choir','both']")).toEqual([
      "Etiqueta ambas",
      "Etiqueta coro",
    ]);
    expect(await q("'music'")).toEqual(["Etiqueta música"]);
    expect(await q("null,null,'with'")).toEqual([]);
    expect(await q("null,null,'without'")).toEqual([
      "Etiqueta ambas",
      "Etiqueta coro",
      "Etiqueta música",
    ]);
    expect(await q("null,null,null,'nadie'")).toEqual([]);
    const artists = await as(
      db,
      U.admin,
      `select artist from public.library_song_artists('${org}')`,
    );
    expect(Array.isArray(artists.rows)).toBe(true);
    const denied = await as(
      db,
      U.plain,
      `select artist from public.library_song_artists('${org}')`,
    );
    expect(denied.rows).toHaveLength(0);
  });
  it("lets Música Responsable and Colabora read songs through the library and RLS only", async () => {
    const song = (await add(U.musicResp, "Lectura de equipo", "music")).rows[0]
      .song;
    for (const u of [U.musicResp, U.musicCollab]) {
      const found = await as(
        db,
        u,
        `select id from public.search_song_library('${org}','Lectura de equipo',1)`,
      );
      expect(found.rows.map((r) => r.id)).toContain(song);
      const direct = await as(
        db,
        u,
        `select id from public.songs where id='${song}'`,
      );
      expect(direct.rows).toHaveLength(1);
    }
    for (const u of [U.musicViewer, U.plain]) {
      const denied = await as(
        db,
        u,
        `select id from public.songs where id='${song}'`,
      );
      expect(denied.rows).toHaveLength(0);
    }
  });
  it("keeps the old three-argument call and denies a plain member", async () => {
    const rows = (
      await as(
        db,
        U.admin,
        `select title from public.search_song_library('${org}','Etiqueta',1)`,
      )
    ).rows;
    expect(rows).toHaveLength(3);
    const denied = await as(
      db,
      U.plain,
      `select title from public.search_song_library('${org}','Etiqueta',1,'choir')`,
    );
    expect(denied.rows).toEqual([]);
  });
});
