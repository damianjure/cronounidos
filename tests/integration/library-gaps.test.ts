import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, org, otherOrg } from "../helpers/access-world";

// Biblioteca (plan UI/UX, tanda 6): el filtro «sin enlaces» y los números de los
// chips «Sin letra N» / «Sin enlaces N». Una canción sin enlaces no tiene Spotify
// ni YouTube; una letra en blanco cuenta como vacía.
let w: World;
const search = async (by: number, args: string) =>
  (
    await w.as(
      by,
      `select title, total from public.search_song_library('${org}'${args})`,
    )
  ).rows as { title: string; total: string | number }[];

beforeAll(async () => {
  w = await World.create();
  // 12 songs: n%2=0 has lyrics; n%3=0 has Spotify; n%4=0 has YouTube (null on the rest; lyrics
  // that are only blanks count as missing).
  await w.db.exec(
    `insert into public.songs(id,org_id,title,artist,lyrics,spotify_url,youtube_url)
       select gen_random_uuid(),'${org}','Cancion '||lpad(n::text,2,'0'),'Artista',
              case when n % 2 = 0 then 'Letra' else '  ' end,
              case when n % 3 = 0 then 'https://open.spotify.com/track/'||lpad(n::text,22,'0') else null end,
              case when n % 4 = 0 then 'https://www.youtube.com/watch?v='||lpad(n::text,11,'0') else null end
       from generate_series(1,12) n`,
  );
});
afterAll(async () => await w.db.close());

describe("search_song_library › p_links", () => {
  it("«without» keeps the songs with neither Spotify nor YouTube, and counts them", async () => {
    const rows = await search(U.admin, `,'',1,null,null,null,null,'without'`);
    // With a link: multiples of 3 or 4 → 3,4,6,8,9,12 (6 songs). Without: 6.
    expect(rows.map((r) => r.title)).toEqual([
      "Cancion 01",
      "Cancion 02",
      "Cancion 05",
      "Cancion 07",
      "Cancion 10",
      "Cancion 11",
    ]);
    expect(Number(rows[0].total)).toBe(6);
  });

  it("«with» is the complement", async () => {
    const rows = await search(U.admin, `,'',1,null,null,null,null,'with'`);
    expect(rows).toHaveLength(6);
    expect(Number(rows[0].total)).toBe(6);
  });

  it("combines with the lyrics filter", async () => {
    const rows = await search(
      U.admin,
      `,'',1,null,null,'without',null,'without'`,
    );
    expect(rows.map((r) => r.title)).toEqual([
      "Cancion 01",
      "Cancion 05",
      "Cancion 07",
      "Cancion 11",
    ]);
  });

  it("without the parameter the search answers as before", async () => {
    const rows = await search(U.admin, `,'',1`);
    expect(rows).toHaveLength(12);
    expect(Number(rows[0].total)).toBe(12);
  });

  it("whoever cannot read the library gets nothing", async () => {
    expect(
      await search(U.plain, `,'',1,null,null,null,null,'without'`),
    ).toEqual([]);
  });
});

describe("library_song_gaps", () => {
  const gaps = async (by: number) =>
    (
      await w.as(
        by,
        `select without_lyrics, without_links from public.library_song_gaps('${org}')`,
      )
    ).rows as {
      without_lyrics: string | number;
      without_links: string | number;
    }[];

  it("counts the songs without lyrics and without links, the same as the filters", async () => {
    const [row] = await gaps(U.admin);
    expect(Number(row.without_lyrics)).toBe(6);
    expect(Number(row.without_links)).toBe(6);
  });

  it("whoever cannot read the library sees zeros, not the real numbers", async () => {
    const [row] = await gaps(U.plain);
    expect(Number(row.without_lyrics)).toBe(0);
    expect(Number(row.without_links)).toBe(0);
  });

  it("is not executable by anon", async () => {
    const r = await w.db.query<{ ok: boolean }>(
      `select has_function_privilege('anon','public.library_song_gaps(uuid)','execute') as ok`,
    );
    expect(r.rows[0].ok).toBe(false);
  });

  it("asking for another organization's library gives zeros and no rows", async () => {
    const r = await w.as(
      U.admin,
      `select without_lyrics, without_links from public.library_song_gaps('${otherOrg}')`,
    );
    expect(Number(r.rows[0].without_lyrics)).toBe(0);
    expect(Number(r.rows[0].without_links)).toBe(0);
    const rows = await w.as(
      U.admin,
      `select title from public.search_song_library('${otherOrg}','',1,null,null,null,null,'without')`,
    );
    expect(rows.rows).toEqual([]);
  });

  it("the search is not executable by anon either", async () => {
    const r = await w.db.query<{ ok: boolean }>(
      `select has_function_privilege('anon','public.search_song_library(uuid,text,integer,text,text[],text,text,text)','execute') as ok`,
    );
    expect(r.rows[0].ok).toBe(false);
  });
});
