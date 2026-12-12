import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Auditoría de permisos de Música y Multimedia (10/12/2026), hallazgos 2, 3, 4 y 6.
// Cuentas del mundo de pruebas: musicResp / musicCollab = Responsable e Integrante
// de Música; soundResp / soundCollab = Responsable e Integrante de Multimedia.
let w: World;
const run = (by: number, sql: string) => w.as(by, sql);
const faculty = (
  by: number,
  team: string,
  user: number,
  f: string,
  on = true,
) =>
  run(
    by,
    `select public.set_member_faculty('${org}','${team}','${id(user)}','${f}',${on})`,
  );

const P = { loose: id(710), acct: id(711), resp: id(712) };
const add = (by: number, team: string, person: string) =>
  run(
    by,
    `select public.add_team_members('${org}','${team}',array['${person}']::uuid[])`,
  );
const remove = (by: number, team: string, person: string) =>
  run(by, `select public.remove_team_member('${org}','${team}','${person}')`);
const inTeam = async (team: string, person: string) =>
  (
    await w.db.query(
      `select 1 from public.team_memberships where team_id='${team}' and person_id='${person}'`,
    )
  ).rows.length === 1;
const levelOf = async (user: number, team: string) =>
  (
    await w.db.query<{ level: string }>(
      `select level from public.area_roles where team_id='${team}' and user_id='${id(user)}'`,
    )
  ).rows[0]?.level ?? null;

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: t.multimedia, level: "collaborator" },
  ]);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${P.loose}','${org}','Mora','Fake'),('${P.acct}','${org}','Beto','Fake');
     update public.profiles set person_id='${P.acct}', org_id='${org}' where user_id='${id(U.plain)}'`,
  );
});
afterAll(async () => await w.db.close());

describe("hallazgo 2: «Asignar puestos» y «Manejar integrantes» son dos facultades", () => {
  it("«Asignar puestos» sola no suma ni quita integrantes", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign");
    await expect(add(U.musicCollab, w.teams.music, P.loose)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await inTeam(w.teams.music, P.loose)).toBe(false);
    await w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.loose}')`,
    );
    await expect(remove(U.musicCollab, w.teams.music, P.loose)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await inTeam(w.teams.music, P.loose)).toBe(true);
    await w.db.exec(
      `delete from public.team_memberships where person_id='${P.loose}'`,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign", false);
  });

  it("«Manejar integrantes» suma (con acceso) y quita (sacando el acceso) en su equipo", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "manage_members");
    await add(U.musicCollab, w.teams.music, P.acct);
    expect(await inTeam(w.teams.music, P.acct)).toBe(true);
    expect(await levelOf(U.plain, w.teams.music)).toBe("collaborator");
    await remove(U.musicCollab, w.teams.music, P.acct);
    expect(await inTeam(w.teams.music, P.acct)).toBe(false);
    expect(await levelOf(U.plain, w.teams.music)).toBeNull();
    await faculty(
      U.musicResp,
      w.teams.music,
      U.musicCollab,
      "manage_members",
      false,
    );
  });

  it("quien edita la nómina no mueve filas escribiendo directo en la tabla", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "manage_members");
    await add(U.musicCollab, w.teams.music, P.loose);
    await run(
      U.musicCollab,
      `update public.team_memberships set person_id='${P.acct}' where person_id='${P.loose}'`,
    );
    expect(await inTeam(w.teams.music, P.loose)).toBe(true);
    expect(await inTeam(w.teams.music, P.acct)).toBe(false);
    await remove(U.musicCollab, w.teams.music, P.loose);
    await faculty(
      U.musicResp,
      w.teams.music,
      U.musicCollab,
      "manage_members",
      false,
    );
  });

  it("la nómina tampoco se escribe directo por la tabla con «Asignar puestos»", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign");
    await expect(
      run(
        U.musicCollab,
        `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.loose}')`,
      ),
    ).rejects.toThrow(/row-level security/);
    await w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.loose}')`,
    );
    const upd = await run(
      U.musicCollab,
      `update public.team_memberships set person_id='${P.acct}' where person_id='${P.loose}'`,
    );
    expect(upd.affectedRows).toBe(0);
    expect(await inTeam(w.teams.music, P.loose)).toBe(true);
    await w.db.exec(
      `delete from public.team_memberships where person_id='${P.loose}'`,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign", false);
  });

  it("un titular de «Manejar integrantes» no quita Responsables ni toca otro equipo", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "manage_members");
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${P.resp}','${org}','Rita','Fake');
       update public.profiles set person_id='${P.resp}', org_id='${org}' where user_id='${id(U.musicResp)}';
       insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.resp}') on conflict do nothing`,
    );
    await expect(remove(U.musicCollab, w.teams.music, P.resp)).rejects.toThrow(
      /Responsible/,
    );
    await expect(
      add(U.musicCollab, w.teams.multimedia, P.loose),
    ).rejects.toThrow(/Forbidden/);
    await faculty(
      U.musicResp,
      w.teams.music,
      U.musicCollab,
      "manage_members",
      false,
    );
  });

  it("no vale en otro equipo, no da permisos de asignar y se apaga", async () => {
    await expect(
      add(U.musicCollab, w.teams.multimedia, P.loose),
    ).rejects.toThrow(/Forbidden/);
    expect(await w.can(U.musicCollab, "assign", w.teams.music)).toBe(false);
    await faculty(
      U.musicResp,
      w.teams.music,
      U.musicCollab,
      "manage_members",
      false,
    );
    await expect(add(U.musicCollab, w.teams.music, P.loose)).rejects.toThrow(
      /Forbidden/,
    );
  });

  it("no existe en Programa y solo la da quien gestiona las facultades del equipo", async () => {
    await expect(
      faculty(
        U.programResp,
        w.teams.program,
        U.programCollab,
        "manage_members",
      ),
    ).rejects.toThrow(/Invalid faculty/);
    await expect(
      faculty(U.musicCollab, w.teams.music, U.musicCollab, "manage_members"),
    ).rejects.toThrow(/Forbidden/);
  });

  it("siguen pudiendo el Responsable del equipo, Programa y Administración", async () => {
    await add(U.musicResp, w.teams.music, P.loose);
    await remove(U.musicResp, w.teams.music, P.loose);
    // F2.3: Programa edits its own team's roster, not Música's.
    await add(U.programResp, w.teams.program, P.loose);
    await remove(U.admin, w.teams.program, P.loose);
    expect(await inTeam(w.teams.program, P.loose)).toBe(false);
  });

  it("los puestos de una reunión solo se escriben por función: ni «Asignar puestos» ni el Responsable los tocan por la tabla", async () => {
    const role = id(713),
      meeting = id(714);
    await w.db.exec(
      `insert into public.roles(id,org_id,team_id,name) values('${role}','${org}',null,'Apoyo');
       insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Futura',current_date+5,'10:00')`,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign");
    for (const by of [U.musicCollab, U.musicResp])
      await expect(
        run(
          by,
          `insert into public.meeting_required_positions(org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${org}','${meeting}','${w.teams.music}','${role}','required',1)`,
        ),
      ).rejects.toThrow(/permission denied/);
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign", false);
  });
});

describe("hallazgo 3: la facultad «asignar» alcanza para asignar puestos", () => {
  it("«asignar» trae consultar personas, solo en su equipo", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign", false);
    expect(await w.can(U.musicCollab, "read_people", w.teams.music)).toBe(
      false,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign");
    expect(await w.can(U.musicCollab, "assign", w.teams.music)).toBe(true);
    expect(await w.can(U.musicCollab, "read_people", w.teams.music)).toBe(true);
    expect(await w.can(U.musicCollab, "read_people", w.teams.sound)).toBe(
      false,
    );
    expect(await w.can(U.musicCollab, "read_people")).toBe(false);
  });

  it("apagar la facultad quita las dos cosas; «confirmar» sola no consulta personas", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign", false);
    expect(await w.can(U.musicCollab, "assign", w.teams.music)).toBe(false);
    expect(await w.can(U.musicCollab, "read_people", w.teams.music)).toBe(
      false,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "confirm");
    expect(await w.can(U.musicCollab, "read_people", w.teams.music)).toBe(
      false,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "confirm", false);
  });

  it("el Integrante de Multimedia con «asignar» pasa la puerta de asignar puestos", async () => {
    await faculty(U.soundResp, w.teams.multimedia, U.soundCollab, "assign");
    expect(await w.can(U.soundCollab, "read_people", w.teams.multimedia)).toBe(
      true,
    );
    expect(await w.can(U.soundCollab, "read_people", w.teams.music)).toBe(
      false,
    );
  });
});

describe("hallazgo 4: el repertorio previo lo publica quien escribe en Música", () => {
  const s1 = id(720);
  const items = JSON.stringify([{ songId: s1, key: "G" }]);
  const day = "current_date+60";
  let adv: string;
  beforeAll(async () => {
    await w.db.exec(
      `insert into public.songs(id,org_id,title,artist,lyrics) values('${s1}','${org}','Canción Uno','X','Letra')`,
    );
    adv = (
      await run(
        U.musicResp,
        `select public.save_advance_repertoire('${org}','date',${day},null,'${items}'::jsonb,null) i`,
      )
    ).rows[0].i as string;
  });

  it("un Integrante de Música también lo guarda", async () => {
    await run(
      U.musicCollab,
      `select public.save_advance_repertoire('${org}','date',current_date+61,null,'${items}'::jsonb,null)`,
    );
  });

  it("Multimedia no lo guarda ni reintenta el compartido", async () => {
    await expect(
      run(
        U.soundCollab,
        `select public.save_advance_repertoire('${org}','date',current_date+62,null,'${items}'::jsonb,null)`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      run(U.soundCollab, `select public.retry_advance_repertoire('${adv}')`),
    ).rejects.toThrow(/Forbidden/);
  });

  it("puede seguir viendo la lista y descartar uno en espera", async () => {
    const list = await run(
      U.musicCollab,
      `select public.list_advance_repertoires('${org}') r`,
    );
    expect(JSON.stringify(list.rows[0].r)).toContain(adv);
    await run(
      U.musicCollab,
      `select public.discard_advance_repertoire('${adv}')`,
    );
  });
});

describe("hallazgo 6: el código de una función solo lo cambia Administración", () => {
  const role = id(730);
  beforeAll(async () => {
    await w.db.exec(
      `insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${w.teams.multimedia}','Letras')`,
    );
  });

  it("el Responsable de Multimedia edita el nombre pero no el código", async () => {
    await run(
      U.soundResp,
      `update public.roles set name='Letras y proyección' where id='${role}'`,
    );
    await expect(
      run(
        U.soundResp,
        `update public.roles set role_code='letras' where id='${role}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      run(
        U.soundResp,
        `insert into public.roles(org_id,team_id,name,role_code) values('${org}','${w.teams.multimedia}','Otra','otra')`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });

  it("Administración sí; y el Responsable puede crear una función sin código", async () => {
    await run(
      U.admin,
      `update public.roles set role_code='letras' where id='${role}'`,
    );
    await expect(
      run(
        U.soundResp,
        `update public.roles set role_code=null where id='${role}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await run(
      U.soundResp,
      `insert into public.roles(org_id,team_id,name) values('${org}','${w.teams.multimedia}','Cámara')`,
    );
    const r = await w.db.query<{ role_code: string | null }>(
      `select role_code from public.roles where id='${role}'`,
    );
    expect(r.rows[0].role_code).toBe("letras");
  });
  it("tampoco con un upsert; el sistema (sin sesión) sí puede escribirlo", async () => {
    await expect(
      run(
        U.soundResp,
        `insert into public.roles(id,org_id,team_id,name,role_code) values('${role}','${org}','${w.teams.multimedia}','Letras','otro') on conflict (id) do update set role_code=excluded.role_code`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await w.db.exec(
      `update public.roles set role_code='letras' where id='${role}'`,
    );
  });
});
