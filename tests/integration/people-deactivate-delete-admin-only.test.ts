import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Decisión del propietario (10/12/2026): «solo Administración» desactiva o
// borra a una persona. Hoy las políticas de `people` piden «asignar» de la
// organización, y un Integrante de Programa con «Asignar puestos» (o el
// Responsable de Programa) lo tiene. Editar el nombre sigue con «asignar».
let w: World;
const run = (by: number, sql: string) => w.as(by, sql);
const P = {
  a: id(770),
  b: id(771),
  c: id(772),
  d: id(773),
  e: id(774),
  inactive: id(775),
};
const active = async (p: string) =>
  (
    await w.db.query<{ active: boolean }>(
      `select active from public.people where id='${p}'`,
    )
  ).rows[0]?.active;

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name,active) values
      ('${P.a}','${org}','Ana','Fake',true),('${P.b}','${org}','Beto','Fake',true),
      ('${P.c}','${org}','Cora','Fake',true),('${P.d}','${org}','Dana','Fake',true),
      ('${P.e}','${org}','Eli','Fake',true),('${P.inactive}','${org}','Ines','Fake',false)`,
  );
  await run(
    U.programResp,
    `select public.set_member_faculty('${org}','${t.program}','${id(U.programCollab)}','assign',true)`,
  );
});
afterAll(async () => await w.db.close());

describe("quien no es Administración no desactiva ni borra personas", () => {
  it("un Integrante de Programa con «Asignar puestos»", async () => {
    await expect(
      run(
        U.programCollab,
        `update public.people set active=false where id='${P.a}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      run(U.programCollab, `delete from public.people where id='${P.a}'`),
    ).rejects.toThrow(/Forbidden/);
    expect(await active(P.a)).toBe(true);
  });

  it("el Responsable de Programa tampoco (solo Administración)", async () => {
    await expect(
      run(
        U.programResp,
        `update public.people set active=false where id='${P.b}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      run(U.programResp, `delete from public.people where id='${P.b}'`),
    ).rejects.toThrow(/Forbidden/);
    expect(await active(P.b)).toBe(true);
  });
});

describe("lo que ya estaba permitido sigue igual", () => {
  it("editar el nombre y reactivar siguen con «asignar»", async () => {
    await run(
      U.programCollab,
      `update public.people set first_name='Anita' where id='${P.c}'`,
    );
    await run(
      U.programCollab,
      `update public.people set active=true where id='${P.inactive}'`,
    );
    expect(await active(P.inactive)).toBe(true);
    const r = await w.db.query<{ first_name: string }>(
      `select first_name from public.people where id='${P.c}'`,
    );
    expect(r.rows[0].first_name).toBe("Anita");
  });

  it("Administración sí desactiva y borra", async () => {
    await run(
      U.admin,
      `update public.people set active=false where id='${P.d}'`,
    );
    expect(await active(P.d)).toBe(false);
    await run(U.admin, `delete from public.people where id='${P.e}'`);
    expect(await active(P.e)).toBeUndefined();
  });

  it("el sistema (sin sesión) no queda frenado", async () => {
    await w.db.exec(`select set_config('request.jwt.claim.sub','',false)`);
    await w.db.exec(`update public.people set active=false where id='${P.c}'`);
    expect(await active(P.c)).toBe(false);
  });
});
