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
    insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}'),('${org}','${team}','${orphan}') on conflict do nothing;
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

  it("el Responsable del propio equipo no puede nombrar (solo Admin)", async () => {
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

describe("responsible_naming_info (qué ve la hoja del integrante)", () => {
  let free: string; // equipo sin Responsable: lo gestiona Programa
  const info = async (by: number | null, t: string) =>
    (
      await w.as<{ j: { canName: boolean; accounts?: string[] } }>(
        by,
        `select public.responsible_naming_info('${t}') j`,
      )
    ).rows[0].j;
  beforeAll(async () => {
    free = (
      await w.as<{ id: string }>(
        U.programResp,
        `select public.create_team('${org}','Sin responsable') as id`,
      )
    ).rows[0].id;
    await w.save(U.plain, null, [{ team: free, level: "collaborator" }]);
    await w.db.exec(`
      insert into public.people(id,org_id,first_name,last_name) values('${id(912)}','${org}','Beto','Ficticio');
      update public.profiles set person_id='${id(912)}', org_id='${org}' where user_id='${id(U.plain)}';
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${free}','${id(912)}') on conflict do nothing`);
  });

  it("solo Admin puede nombrar en un equipo sin Responsable y ve qué integrantes tienen cuenta", async () => {
    // Control positivo de los rechazos de abajo.
    const j = await info(U.admin, free);
    expect(j.canName).toBe(true);
    expect(j.accounts).toContain(id(912));
    const call = `select public.set_team_responsible_for_person('${free}','${id(912)}',true)`;
    expect(await info(U.programResp, free)).toEqual({ canName: false });
    await expect(w.as(U.programResp, call)).rejects.toThrow(/Forbidden/);
    await w.as(U.admin, call);
    const n = await w.db.query(
      `select 1 from public.team_responsible_proposals where team_id='${free}' and user_id='${id(U.plain)}' and status='pending'`,
    );
    expect(n.rows).toHaveLength(1);
  });

  it("en un equipo con Responsable, Admin sí; no Programa, ni el propio Responsable, ni un Integrante", async () => {
    expect((await info(U.admin, team)).canName).toBe(true);
    expect(await info(U.programResp, team)).toEqual({ canName: false });
    // Programa tampoco puede nombrar ahí por la función de la hoja.
    await expect(naming(U.programResp, person)).rejects.toThrow(/Forbidden/);
    expect(await info(U.soundCollab, team)).toEqual({ canName: false });
    expect(await info(U.plain, free)).toEqual({ canName: false });
  });

  it("sin sesión no dice nada; y solo lista personas del propio equipo", async () => {
    await expect(info(null, free)).rejects.toThrow();
    // Carla tiene cuenta activa pero NO es de este equipo: ni se lista ni se puede nombrar.
    await w.db.exec(`
      insert into public.people(id,org_id,first_name,last_name) values('${id(913)}','${org}','Carla','Ficticia');
      update public.profiles set person_id='${id(913)}', org_id='${org}' where user_id='${id(U.soundCollab)}'`);
    const j = await info(U.admin, free);
    expect(j.accounts).toContain(id(912)); // control: la integrante sí está
    expect(j.accounts).not.toContain(id(913));
    await expect(
      w.as(
        U.admin,
        `select public.set_team_responsible_for_person('${free}','${id(913)}',true)`,
      ),
    ).rejects.toThrow(/Invalid account/);
  });
});
