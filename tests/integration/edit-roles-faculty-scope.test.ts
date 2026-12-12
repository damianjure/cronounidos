import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Permissions audit 10/12/2026, stage 3b. The faculty «Editar funciones» of an
// Integrante de Programa becomes an org-wide `edit_roles` grant (source =
// 'area_role'). It keeps working over Programa and the teams Programa runs
// (program_managed) but no longer over roles/teams of Música, Sonido or any other
// team, nor over a custom team that is not program_managed.
let w: World;
const run = (by: number | null, sql: string) => w.as(by, sql);
const R = {
  prog: id(820),
  music: id(821),
  sound: id(822),
  managed: id(823),
  custom: id(824),
  newProg: id(825),
};
const T = { managed: id(830), custom: id(831), made: id(832) };

const roleRows = async (rid: string) =>
  (await w.db.query(`select name from public.roles where id='${rid}'`)).rows;
const rename = async (by: number, rid: string, name: string) =>
  (
    await run(
      by,
      `update public.roles set name='${name}' where id='${rid}' returning id`,
    )
  ).rows.length;
const del = async (by: number, rid: string) =>
  (await run(by, `delete from public.roles where id='${rid}' returning id`))
    .rows.length;
const insertRole = (by: number, rid: string, team: string, name: string) =>
  run(
    by,
    `insert into public.roles(id,org_id,team_id,name) values('${rid}','${org}','${team}','${name}')`,
  );
const renameTeam = async (by: number, tid: string, name: string) =>
  (
    await run(
      by,
      `update public.teams set name='${name}' where id='${tid}' returning id`,
    )
  ).rows.length;
const delTeam = async (by: number, tid: string) =>
  (await run(by, `delete from public.teams where id='${tid}' returning id`))
    .rows.length;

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
  for (const f of ["edit_roles", "confirm"])
    await run(
      U.programResp,
      `select public.set_member_faculty('${org}','${t.program}','${id(U.programCollab)}','${f}',true)`,
    );
  // Teams: one run by Programa (created by its Responsable → program_managed) and one custom
  await run(
    U.programResp,
    `insert into public.teams(id,org_id,name) values('${T.managed}','${org}','Acogida')`,
  );
  await w.db.exec(
    `insert into public.teams(id,org_id,name) values('${T.custom}','${org}','Jóvenes')`,
  );
  await w.db.exec(
    `insert into public.roles(id,org_id,team_id,name) values
     ('${R.prog}','${org}','${t.program}','Coordinador'),
     ('${R.music}','${org}','${t.music}','Guitarra'),
     ('${R.sound}','${org}','${t.sound}','Mezcla'),
     ('${R.managed}','${org}','${T.managed}','Puerta'),
     ('${R.custom}','${org}','${T.custom}','Cafe')`,
  );
});
afterAll(async () => await w.db.close());

describe("data model: «teams of Programa»", () => {
  it("a team created by the Responsable de Programa is program_managed; a custom one is not", async () => {
    const r = await w.db.query<{ id: string; program_managed: boolean }>(
      `select id,program_managed from public.teams where id in ('${T.managed}','${T.custom}')`,
    );
    const m = Object.fromEntries(r.rows.map((x) => [x.id, x.program_managed]));
    expect(m[T.managed]).toBe(true);
    expect(m[T.custom]).toBe(false);
  });
});

describe("Integrante de Programa with «Editar funciones» (+ «Confirmar»)", () => {
  it("holds a global edit_roles grant and a global confirm grant", async () => {
    expect(await w.can(U.programCollab, "edit_roles")).toBe(true);
    expect(await w.can(U.programCollab, "confirm")).toBe(true);
  });
  it("keeps managing the roles of Programa (insert, rename, delete)", async () => {
    await insertRole(U.programCollab, R.newProg, w.teams.program, "Apoyo");
    expect(await rename(U.programCollab, R.newProg, "Apoyo 2")).toBe(1);
    expect(await del(U.programCollab, R.newProg)).toBe(1);
    expect(await rename(U.programCollab, R.prog, "Coordinador 2")).toBe(1);
  });
  it("keeps managing the roles of a program_managed team", async () => {
    expect(await rename(U.programCollab, R.managed, "Puerta 2")).toBe(1);
  });
  it("cannot rename or delete roles of Música, Sonido or a custom team", async () => {
    for (const r of [R.music, R.sound, R.custom]) {
      expect(await rename(U.programCollab, r, "Hack")).toBe(0);
      expect(await del(U.programCollab, r)).toBe(0);
      expect(await roleRows(r)).toHaveLength(1);
    }
  });
  it("cannot create roles in another team", async () => {
    for (const t of [w.teams.music, w.teams.sound, T.custom])
      await expect(
        insertRole(U.programCollab, id(840), t, "Nuevo"),
      ).rejects.toThrow(/row-level security/);
  });
  it("cannot move a role of Programa into Música (with check)", async () => {
    await expect(
      run(
        U.programCollab,
        `update public.roles set team_id='${w.teams.music}' where id='${R.prog}'`,
      ),
    ).rejects.toThrow();
  });
  it("can create a team, and rename/delete a program_managed one", async () => {
    await run(
      U.programCollab,
      `insert into public.teams(id,org_id,name) values('${T.made}','${org}','Nuevo equipo')`,
    );
    expect(await renameTeam(U.programCollab, T.managed, "Acogida 2")).toBe(1);
    await run(
      U.programResp,
      `insert into public.teams(id,org_id,name) values('${id(833)}','${org}','Efímero')`,
    );
    expect(await delTeam(U.programCollab, id(833))).toBe(1);
  });
  it("cannot rename or delete a custom team that is not program_managed", async () => {
    expect(await renameTeam(U.programCollab, T.custom, "Hack")).toBe(0);
    expect(await delTeam(U.programCollab, T.custom)).toBe(0);
  });
  it("base teams stay locked (also for Programa, by the guard)", async () => {
    expect(await renameTeam(U.programCollab, w.teams.music, "Otra")).toBe(0);
    expect(await delTeam(U.programCollab, w.teams.music)).toBe(0);
    await expect(
      renameTeam(U.programResp, w.teams.music, "Otra"),
    ).rejects.toThrow(/Base team is locked/);
    await expect(delTeam(U.programResp, w.teams.music)).rejects.toThrow(
      /Base team is locked/,
    );
  });
});

describe("teams created by the faculty holder (stage 3b, owner option B)", () => {
  const made = id(860);
  const managed = async (tid: string) =>
    (
      await w.db.query<{ program_managed: boolean }>(
        `select program_managed from public.teams where id='${tid}'`,
      )
    ).rows[0]?.program_managed;
  it("a team created by the faculty holder is program_managed and the creator keeps managing it", async () => {
    await run(
      U.programCollab,
      `insert into public.teams(id,org_id,name) values('${made}','${org}','Creado por Integrante')`,
    );
    expect(await managed(made)).toBe(true);
    await insertRole(U.programCollab, id(861), made, "Anfitrión");
    expect(await rename(U.programCollab, id(861), "Anfitrión 2")).toBe(1);
    expect(await renameTeam(U.programCollab, made, "Creado 2")).toBe(1);
    expect(await del(U.programCollab, id(861))).toBe(1);
    expect(await delTeam(U.programCollab, made)).toBe(1);
  });
  it("the earlier team created in this world by the holder is managed too", async () => {
    expect(await managed(T.made)).toBe(true);
  });
  it("a loose global edit_roles holder, Admin and a team-scoped holder do not create managed teams", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id,source) values('${org}','${id(U.soundResp)}','edit_roles',null,null)`,
    );
    await run(
      U.soundResp,
      `insert into public.teams(id,org_id,name) values('${id(862)}','${org}','Suelto')`,
    );
    expect(await managed(id(862))).toBe(false);
    await run(
      U.admin,
      `insert into public.teams(id,org_id,name) values('${id(863)}','${org}','Admin')`,
    );
    expect(await managed(id(863))).toBe(false);
    await w.save(U.musicCollab, null, [
      { team: w.teams.music, level: "collaborator" },
    ]);
    await run(
      U.musicResp,
      `select public.set_member_faculty('${org}','${w.teams.music}','${id(U.musicCollab)}','edit_roles',true)`,
    );
    await expect(
      run(
        U.musicCollab,
        `insert into public.teams(id,org_id,name) values('${id(864)}','${org}','Nope')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
  it("another derived global edit_roles grant (not a Programa faculty) does not make a team managed", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id,source) values('${org}','${id(U.pastor)}','edit_roles',null,'area_role')`,
    );
    await run(
      U.pastor,
      `insert into public.teams(id,org_id,name) values('${id(866)}','${org}','Derivado ajeno')`,
    );
    expect(await managed(id(866))).toBe(false);
  });
  it("cannot create a base team nor flag a team as managed on insert by hand", async () => {
    await expect(
      run(
        U.programCollab,
        `insert into public.teams(id,org_id,name,area_key) values('${id(865)}','${org}','Falso','sound')`,
      ),
    ).rejects.toThrow();
  });
});

describe("extra edges (rls-reviewer)", () => {
  it("roles without a team are out of reach for the faculty holder", async () => {
    const rid = id(850);
    await w.db.exec(
      `insert into public.roles(id,org_id,team_id,name) values('${rid}','${org}',null,'Suelto')`,
    );
    expect(await rename(U.programCollab, rid, "Hack")).toBe(0);
    await expect(
      run(
        U.programCollab,
        `insert into public.roles(id,org_id,team_id,name) values('${id(851)}','${org}',null,'X')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
  it("cannot flip program_managed or area_key on a team, nor move a Música role into Programa", async () => {
    await expect(
      run(
        U.programCollab,
        `update public.teams set program_managed=false where id='${T.made}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect(
      (
        await run(
          U.programCollab,
          `update public.teams set program_managed=true where id='${T.custom}' returning id`,
        )
      ).rows,
    ).toHaveLength(0);
    expect(
      (
        await run(
          U.programCollab,
          `update public.roles set team_id='${w.teams.program}' where id='${R.music}' returning id`,
        )
      ).rows,
    ).toHaveLength(0);
  });
  it("anon cannot write roles or teams", async () => {
    for (const sql of [
      `update public.roles set name='x' where id='${R.prog}'`,
      `delete from public.teams where id='${T.custom}'`,
    ])
      await expect(run(null, sql)).rejects.toThrow();
  });
});

describe("unchanged for everyone else", () => {
  it("Responsable of Música edits the roles of its own team only", async () => {
    expect(await rename(U.musicResp, R.music, "Guitarra 2")).toBe(1);
    expect(await rename(U.musicResp, R.sound, "Hack")).toBe(0);
    expect(await rename(U.musicResp, R.prog, "Hack")).toBe(0);
  });
  it("Responsable de Programa keeps every team", async () => {
    expect(await rename(U.programResp, R.music, "Guitarra 3")).toBe(1);
    expect(await rename(U.programResp, R.custom, "Cafe 2")).toBe(1);
    expect(await renameTeam(U.programResp, T.custom, "Jóvenes 2")).toBe(1);
  });
  it("Admin keeps every team", async () => {
    expect(await rename(U.admin, R.sound, "Mezcla 2")).toBe(1);
    expect(await renameTeam(U.admin, T.custom, "Jóvenes 3")).toBe(1);
  });
  it("a loose (source null) global edit_roles grant keeps working everywhere", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id,source) values('${org}','${id(U.plain)}','edit_roles',null,null),('${org}','${id(U.plain)}','read_people',null,null)`,
    );
    expect(await rename(U.plain, R.music, "Guitarra 4")).toBe(1);
  });
});

describe("meeting positions follow the same scope (stage 3b)", () => {
  const meeting = id(850);
  const version = async () =>
    (
      await w.db.query<{ version: number }>(
        `select version from public.meetings where id='${meeting}'`,
      )
    ).rows[0].version;
  const configure = async (by: number, team: string, role: string) =>
    run(
      by,
      `select public.configure_meeting_position('${meeting}',${await version()},'${team}','${role}','critical',1)`,
    );
  const positionOf = async (team: string) =>
    (
      await w.db.query<{ id: string }>(
        `select id from public.meeting_required_positions where meeting_id='${meeting}' and team_id='${team}'`,
      )
    ).rows[0].id;
  const adjust = async (by: number, position: string) =>
    run(
      by,
      `select public.adjust_meeting_position('${position}',${await version()},'optional',false)`,
    );

  beforeAll(async () => {
    await w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo',current_date+5,'10:00')`,
    );
    await run(
      U.programResp,
      `select public.set_member_faculty('${org}','${w.teams.program}','${id(U.programCollab)}','assign',true)`,
    );
    await configure(U.programResp, w.teams.music, R.music);
  });

  it("the faculty holder configures and adjusts positions of Programa and program-managed teams", async () => {
    await configure(U.programCollab, w.teams.program, R.prog);
    await configure(U.programCollab, T.managed, R.managed);
    await adjust(U.programCollab, await positionOf(T.managed));
  });

  it("cannot configure or adjust positions of another team", async () => {
    await expect(
      configure(U.programCollab, w.teams.music, R.music),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      adjust(U.programCollab, await positionOf(w.teams.music)),
    ).rejects.toThrow(/Forbidden/);
  });

  it("the screen data offers configuration only where the database allows it", async () => {
    const r = await run(
      U.programCollab,
      `select public.get_meeting_staffing('${meeting}') as data`,
    );
    const { teams } = (
      r.rows[0] as { data: { teams: { id: string; configure: boolean }[] } }
    ).data;
    const flag = Object.fromEntries(teams.map((t) => [t.id, t.configure]));
    expect(flag[w.teams.program]).toBe(true);
    expect(flag[w.teams.music]).toBe(false);
  });

  it("Admin still configures any team", async () => {
    await configure(U.admin, w.teams.music, R.music);
  });
});

describe("the screens ask the same question (public.can_edit_roles_in)", () => {
  const ask = async (by: number | null, team: string | null) =>
    (
      await run(
        by,
        `select public.can_edit_roles_in('${org}',${team ? `'${team}'` : "null"}) as ok`,
      )
    ).rows[0];
  it("answers per team for the faculty holder, and false for general roles", async () => {
    expect(await ask(U.programCollab, w.teams.program)).toEqual({ ok: true });
    expect(await ask(U.programCollab, w.teams.music)).toEqual({ ok: false });
    expect(await ask(U.programCollab, null)).toEqual({ ok: false });
    expect(await ask(U.admin, null)).toEqual({ ok: true });
  });
  it("is closed to anon", async () => {
    await expect(ask(null, w.teams.program)).rejects.toThrow();
  });
});
