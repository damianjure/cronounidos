import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, org } from "../helpers/access-world";

// Canciones con páginas de 10 y «1–10 de 120»: la búsqueda devuelve el total de
// canciones que cumplen los MISMOS filtros, sin tocar filas, orden ni permisos.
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
  await w.db.exec(
    `insert into public.songs(id,org_id,title,artist,lyrics)
       select gen_random_uuid(),'${org}','Cancion '||lpad(n::text,3,'0'),
              case when n % 2 = 0 then 'Artista par' else 'Artista impar' end,
              case when n % 3 = 0 then 'Letra' else '' end
       from generate_series(1,60) n`,
  );
});
afterAll(async () => await w.db.close());

describe("search_song_library devuelve el total", () => {
  it("todas las filas de la página llevan el total de la búsqueda, no el de la página", async () => {
    const first = await search(U.admin, `,'',1`);
    expect(first).toHaveLength(51);
    expect(new Set(first.map((r) => Number(r.total)))).toEqual(new Set([60]));
    const second = await search(U.admin, `,'',2`);
    expect(second).toHaveLength(10);
    expect(new Set(second.map((r) => Number(r.total)))).toEqual(new Set([60]));
  });

  it("el total respeta los mismos filtros que las filas", async () => {
    const withLyrics = await search(U.admin, `,'',1,null,null,'with'`);
    expect(withLyrics).toHaveLength(20);
    expect(Number(withLyrics[0].total)).toBe(20);
    const artist = await search(U.admin, `,'',1,null,null,null,'artista par'`);
    expect(Number(artist[0].total)).toBe(30);
    const query = await search(U.admin, `,'Cancion 05',1`);
    expect(query.length).toBe(Number(query[0].total));
  });

  it("no cambia el orden ni las filas de antes", async () => {
    const rows = await search(U.admin, `,'',1`);
    expect(rows[0].title).toBe("Cancion 001");
    expect(rows[49].title).toBe("Cancion 050");
    expect(rows[50].title).toBe("Cancion 051");
  });

  it("sin permiso de lectura no devuelve nada, ni siquiera un total", async () => {
    expect(await search(U.plain, `,'',1`)).toEqual([]);
  });
});
