import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Auditoría de permisos del 10/12/2026 (PENDIENTES): quien tiene «Manejar
// integrantes» podía sumar por la tabla a una persona inactiva, porque
// `add_team_members` lo valida y la política de inserción no. La política no se
// puede quitar: `create_directory_person` inserta con los permisos de quien la
// llama. Queda fuera de este arreglo darle acceso a quien tiene cuenta: no se
// puede expresar en una política y deja a la persona con MENOS acceso, no más.
let w: World;
const run = (by: number, sql: string) => w.as(by, sql);
const P = { inactive: id(720), acct: id(721), active: id(722), fresh: id(723) };

const rosterRows = async (person: string) =>
  (
    await w.db.query(
      `select 1 from public.team_memberships where person_id='${person}'`,
    )
  ).rows.length;

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name,active) values
       ('${P.inactive}','${org}','Ines','Fake',false),
       ('${P.acct}','${org}','Beto','Fake',true),
       ('${P.active}','${org}','Cora','Fake',true),
       ('${P.fresh}','${org}','Dora','Fake',true);
     update public.profiles set person_id='${P.acct}', org_id='${org}' where user_id='${id(U.plain)}'`,
  );
  await run(
    U.musicResp,
    `select public.set_member_faculty('${org}','${t.music}','${id(U.musicCollab)}','manage_members',true)`,
  );
});
afterAll(async () => await w.db.close());

describe("quien tiene «Manejar integrantes» no escribe la nómina por la tabla", () => {
  it("no suma a una persona inactiva (la función también la rechaza)", async () => {
    await expect(
      run(
        U.musicCollab,
        `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.inactive}')`,
      ),
    ).rejects.toThrow(/row-level security/);
    expect(await rosterRows(P.inactive)).toBe(0);
  });
});

// Seguimiento de la revisión de #369 (F3.1): la política de alta dejaba pasar a
// una persona inactiva a quien tiene `assign` DERIVADO de una facultad
// («Asignar puestos») además de «Manejar integrantes». Ese `assign` no es de
// nómina: la excepción es solo para quien tiene derechos de nómina de la
// organización (`has_org_roster_rights`).
describe("el «asignar» derivado de una facultad no salta la regla de persona activa", () => {
  it("«Manejar integrantes» + «Asignar puestos» no suma a una persona inactiva por la tabla", async () => {
    // Integrante de Programa (facultad «Asignar puestos» => `assign` derivado)
    // e Integrante de Música con «Manejar integrantes».
    await w.save(U.soundCollab, null, [
      { team: w.teams.program, level: "collaborator" },
      { team: w.teams.music, level: "collaborator" },
    ]);
    await run(
      U.programResp,
      `select public.set_member_faculty('${org}','${w.teams.program}','${id(U.soundCollab)}','assign',true)`,
    );
    await run(
      U.musicResp,
      `select public.set_member_faculty('${org}','${w.teams.music}','${id(U.soundCollab)}','manage_members',true)`,
    );
    expect(await w.can(U.soundCollab, "assign")).toBe(true);
    await expect(
      run(
        U.soundCollab,
        `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.inactive}')`,
      ),
    ).rejects.toThrow(/row-level security/);
    expect(await rosterRows(P.inactive)).toBe(0);
    // Control positivo: con los mismos permisos, una persona activa sí se suma.
    // Así el rechazo de arriba se debe a la persona inactiva y no a otra cosa.
    await run(
      U.soundCollab,
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.fresh}')`,
    );
    expect(await rosterRows(P.fresh)).toBe(1);
    await w.db.exec(
      `delete from public.team_memberships where person_id='${P.fresh}'`,
    );
  });
});

describe("quien tiene derechos de nómina sí suma a una persona inactiva por la tabla", () => {
  const addInactive = async (user: number, team: string) => {
    await run(
      user,
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${P.inactive}')`,
    );
    expect(await rosterRows(P.inactive)).toBe(1);
    await w.db.exec(
      `delete from public.team_memberships where person_id='${P.inactive}'`,
    );
  };
  it("Administración conserva la excepción", async () => {
    await addInactive(U.admin, w.teams.music);
  });
  it("el Responsable de Programa conserva la excepción en su equipo (F2.3: no en Música)", async () => {
    await addInactive(U.programResp, w.teams.program);
  });
});

describe("lo que ya funcionaba sigue igual", () => {
  it("una persona activa sigue pudiendo sumarse por la política (no se cambia lo que ya andaba)", async () => {
    await run(
      U.musicCollab,
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.fresh}')`,
    );
    expect(await rosterRows(P.fresh)).toBe(1);
    await w.db.exec(
      `delete from public.team_memberships where person_id='${P.fresh}'`,
    );
  });

  it("por la función suma, y a quien tiene cuenta le da acceso", async () => {
    await run(
      U.musicCollab,
      `select public.add_team_members('${org}','${w.teams.music}',array['${P.acct}','${P.active}']::uuid[])`,
    );
    expect(await rosterRows(P.acct)).toBe(1);
    expect(await rosterRows(P.active)).toBe(1);
    const level = (
      await w.db.query<{ level: string }>(
        `select level from public.area_roles where team_id='${w.teams.music}' and user_id='${id(U.plain)}'`,
      )
    ).rows[0]?.level;
    expect(level).toBe("collaborator");
  });

  it("por la función no suma a una persona inactiva", async () => {
    await expect(
      run(
        U.musicCollab,
        `select public.add_team_members('${org}','${w.teams.music}',array['${P.inactive}']::uuid[])`,
      ),
    ).rejects.toThrow(/Invalid person/);
  });
});

// Hallazgo de la verificación independiente: `create_directory_person` es
// `security invoker` y exige «asignar» de la organización. El formulario deja
// desmarcar «Persona activa» y elegir equipo: esa alta inserta una persona
// inactiva en la nómina con los permisos de quien la llama.
describe("el alta unificada de una persona sigue andando", () => {
  const create = (key: number, active: boolean) =>
    run(
      U.programResp,
      `select public.create_directory_person('${org}','${id(key)}','${JSON.stringify(
        {
          firstName: "Eli",
          lastName: "Ficticia",
          active,
          teams: [{ teamId: w.teams.program, roleIds: [] }],
        },
      )}'::jsonb)`,
    );

  it("quien tiene «asignar» de la organización crea una persona inactiva con equipo", async () => {
    await create(900, false);
    const r = await w.db.query(
      `select 1 from public.team_memberships m join public.people p on p.id=m.person_id where p.first_name='Eli' and not p.active`,
    );
    expect(r.rows.length).toBe(1);
  });

  it("y una activa, como siempre", async () => {
    await create(901, true);
    const r = await w.db.query(
      `select 1 from public.team_memberships m join public.people p on p.id=m.person_id where p.first_name='Eli' and p.active`,
    );
    expect(r.rows.length).toBe(1);
  });
});

// Verificación independiente de F3.1: el alta unificada de una persona inactiva
// con equipo, hecha por quien tiene «asignar» DERIVADO de una facultad y
// «Manejar integrantes», falla por completo: no queda persona ni membresía.
describe("el alta unificada con «asignar» derivado no deja nada a medias", () => {
  it("rechaza a una persona inactiva con equipo y no queda persona ni membresía", async () => {
    await w.save(U.soundCollab, null, [
      { team: w.teams.program, level: "collaborator" },
      { team: w.teams.music, level: "collaborator" },
    ]);
    await run(
      U.programResp,
      `select public.set_member_faculty('${org}','${w.teams.program}','${id(U.soundCollab)}','assign',true)`,
    );
    await run(
      U.musicResp,
      `select public.set_member_faculty('${org}','${w.teams.music}','${id(U.soundCollab)}','manage_members',true)`,
    );
    const count = async (sql: string) =>
      (await w.db.query<{ n: number }>(sql)).rows[0].n;
    const peopleBefore = await count(
      `select count(*)::int n from public.people`,
    );
    const rosterBefore = await count(
      `select count(*)::int n from public.team_memberships`,
    );
    await expect(
      run(
        U.soundCollab,
        `select public.create_directory_person('${org}','${id(902)}','${JSON.stringify(
          {
            firstName: "Zoe",
            lastName: "Ficticia",
            active: false,
            teams: [{ teamId: w.teams.music, roleIds: [] }],
          },
        )}'::jsonb)`,
      ),
    ).rejects.toThrow(/row-level security/);
    expect(await count(`select count(*)::int n from public.people`)).toBe(
      peopleBefore,
    );
    expect(
      await count(`select count(*)::int n from public.team_memberships`),
    ).toBe(rosterBefore);
    expect(
      await count(
        `select count(*)::int n from public.people where first_name='Zoe'`,
      ),
    ).toBe(0);
    // Control positivo: el mismo usuario sí crea a una persona activa con equipo.
    await run(
      U.soundCollab,
      `select public.create_directory_person('${org}','${id(903)}','${JSON.stringify(
        {
          firstName: "Ada",
          lastName: "Ficticia",
          active: true,
          teams: [{ teamId: w.teams.music, roleIds: [] }],
        },
      )}'::jsonb)`,
    );
    expect(
      await count(
        `select count(*)::int n from public.people where first_name='Ada'`,
      ),
    ).toBe(1);
  });
});
