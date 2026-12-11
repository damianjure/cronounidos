import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, org } from "../helpers/access-world";

// Review of 10/12/2026 (row 7 of the roles table): who reads which people.
// `people` holds only first name, last name and active; contact data is not here.
let w: World;
const pid = (n: number) =>
  `00000000-0000-4000-8000-0000000007${String(n).padStart(2, "0")}`;
const seen = async (n: number) =>
  (
    await w.as<{ first_name: string }>(
      n,
      `select first_name from public.people where org_id='${org}' order by 1`,
    )
  ).rows.map((r) => r.first_name);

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
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
  await w.db.exec(`
insert into public.people(id,org_id,first_name,last_name) values
('${pid(1)}','${org}','PMusica','X'),('${pid(2)}','${org}','PMultimedia','X'),('${pid(3)}','${org}','PPrograma','X'),('${pid(4)}','${org}','PSinEquipo','X'),('${pid(5)}','${org}','PMusicaYPrograma','X');
insert into public.team_memberships(org_id,team_id,person_id) values
('${org}','${t.music}','${pid(1)}'),('${org}','${t.multimedia}','${pid(2)}'),('${org}','${t.program}','${pid(3)}'),('${org}','${t.music}','${pid(5)}'),('${org}','${t.program}','${pid(5)}');`);
});
afterAll(async () => await w.db.close());

describe("quién lee personas", () => {
  it("Música (Responsable e Integrante) ve solo a los miembros de su equipo", async () => {
    for (const u of [U.musicResp, U.musicCollab])
      expect(await seen(u)).toEqual(["PMusica", "PMusicaYPrograma"]);
  });
  it("Multimedia (Responsable e Integrante) ve solo a los miembros de su equipo", async () => {
    for (const u of [U.soundResp, U.soundCollab])
      expect(await seen(u)).toEqual(["PMultimedia"]);
  });
  it("una cuenta sin equipo no ve a nadie, y Programa ve a todos", async () => {
    expect(await seen(U.plain)).toEqual([]);
    expect(await seen(U.programCollab)).toHaveLength(5);
  });
  it("la tabla no guarda datos de contacto", async () => {
    const c = await w.db.query<{ column_name: string }>(
      `select column_name from information_schema.columns where table_schema='public' and table_name='people'`,
    );
    expect(c.rows.map((r) => r.column_name).sort()).toEqual([
      "active",
      "first_name",
      "id",
      "last_name",
      "org_id",
    ]);
  });
});
