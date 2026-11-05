import { afterAll, beforeAll, expect, it } from "vitest";
import {
  as,
  createWorld,
  Db,
  id,
  music,
  org,
  U,
} from "../helpers/music-fixture";
let db: Db;
beforeAll(async () => {
  db = await createWorld();
  await db.exec(`update public.profiles set org_id='${org}', person_id='${id(U.admin + 1000)}' where user_id='${id(U.admin)}';
    insert into public.team_memberships(org_id,team_id,person_id) values
    ('${org}','${music}','${id(U.musicResp + 1000)}'),
    ('${org}','${music}','${id(U.musicCollab + 1000)}'),
    ('${org}','${music}','${id(U.musicViewer + 1000)}')`);
});
afterAll(async () => db.close());
const names = async (user: number) =>
  (
    await as(
      db,
      user,
      `select first_name||' '||last_name as name from public.people where org_id='${org}' order by name`,
    )
  ).rows.map((r) => r.name);
it("lets a collaborator see teammates, all Responsables, and Admin, but not unrelated people", async () => {
  const visible = await names(U.musicCollab);
  expect(visible).toContain("Persona N3");
  expect(visible).toContain("Persona N4");
  expect(visible).toContain("Persona N2");
  expect(visible).toContain("Persona N7");
  expect(visible).toContain("Persona N1");
  expect(visible).not.toContain("Persona N10");
  expect(visible).toContain("Persona N5");
});
it("does not grant the directory to Solo ve or Consulta", async () => {
  for (const user of [U.musicViewer, U.pastor]) {
    const allowed = await as(
      db,
      user,
      `select public.can_view_people('${org}') as allowed`,
    );
    expect(allowed.rows[0].allowed).toBe(false);
  }
});
it("keeps access tenant-scoped", async () => {
  const rows = await as(
    db,
    U.musicCollab,
    `select id from public.people where org_id='${id(101)}'`,
  );
  expect(rows.rows).toHaveLength(0);
});

it("returns team responsibility labels to Colabora and refuses roles outside the directory", async () => {
  const result = await as(
    db,
    U.musicCollab,
    `select label from public.directory_team_references('${org}')`,
  );
  expect(result.rows.map((row) => row.label)).toEqual(
    expect.arrayContaining([
      "Responsable · Música",
      "Responsable · Sonido",
      "Responsable · Multimedia",
      "Administración",
    ]),
  );
  for (const user of [U.musicViewer, U.pastor])
    await expect(
      as(db, user, `select * from public.directory_team_references('${org}')`),
    ).rejects.toThrow(/Forbidden/);
});
