import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// «Hacer responsable» desde la hoja del integrante: la hoja conoce a la PERSONA,
// el nombramiento necesita la CUENTA. La función por persona solo la resuelve y
// delega: sigue siendo una propuesta que la persona acepta.
let w: World;
let team: string;
const person = id(910);
const orphan = id(911);

const naming = (by: number, p: string, on = true) =>
  w.as(
    by,
    `select public.set_team_responsible_for_person('${team}','${p}',${on})`,
  );
const proposals = async (user: number, status = "pending") =>
  Number(
    (
      await w.db.query<{ n: string }>(
        `select count(*) n from public.team_responsible_proposals where team_id='${team}' and user_id='${id(user)}' and status='${status}'`,
      )
    ).rows[0].n,
  );

beforeAll(async () => {
  w = await World.create();
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  team = (
    await w.as<{ id: string }>(
      U.programResp,
      `select public.create_team('${org}','Jóvenes') as id`,
    )
  ).rows[0].id;
  await w.save(U.musicCollab, null, [{ team, level: "collaborator" }]);
  await w.save(U.soundCollab, null, [{ team, level: "responsible" }]);
  await w.db.exec(`
    insert into public.people(id,org_id,first_name,last_name) values
      ('${person}','${org}','Ana','Ficticia'),('${orphan}','${org}','Sin','Cuenta');
    update public.profiles set person_id='${person}', org_id='${org}' where user_id='${id(U.musicCollab)}';`);
});
afterAll(async () => await w.db.close());

describe("set_team_responsible_for_person", () => {
  it("quien administra propone a la persona y la persona recibe la propuesta (nunca queda nombrada de una)", async () => {
    // Control positivo: la misma llamada que abajo se rechaza, esta funciona.
    await naming(U.admin, person);
    expect(await proposals(U.musicCollab)).toBe(1);
    const level = await w.db.query(
      `select 1 from public.area_roles where team_id='${team}' and user_id='${id(U.musicCollab)}' and level='responsible'`,
    );
    expect(level.rows).toHaveLength(0);
  });

  it("el Responsable del propio equipo no puede nombrar (solo Administración y Programa)", async () => {
    await expect(naming(U.soundCollab, person)).rejects.toThrow(/Forbidden/);
    await expect(naming(U.plain, person)).rejects.toThrow(/Forbidden/);
    await expect(naming(null as unknown as number, person)).rejects.toThrow();
  });

  it("una persona sin cuenta activa no se puede nombrar", async () => {
    await expect(naming(U.admin, orphan)).rejects.toThrow(/Invalid account/);
    await expect(naming(U.admin, id(999))).rejects.toThrow(/Invalid account/);
  });

  it("quitar cancela la propuesta pendiente", async () => {
    await naming(U.admin, person, false);
    expect(await proposals(U.musicCollab)).toBe(0);
    expect(await proposals(U.musicCollab, "cancelled")).toBeGreaterThan(0);
  });

  it("una cuenta suspendida tampoco se puede nombrar", async () => {
    await w.as(
      U.admin,
      `select public.set_member_status('${org}','${id(U.musicCollab)}','suspended')`,
    );
    await expect(naming(U.admin, person)).rejects.toThrow(/Invalid account/);
  });
});
