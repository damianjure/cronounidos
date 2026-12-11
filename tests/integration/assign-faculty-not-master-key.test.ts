import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Permissions audit 10/12/2026, stage 3. The faculty «Asignar puestos» of an
// Integrante de Programa becomes an org-wide `assign` grant. It must keep
// assigning people to posts in every meeting, but it is not a master key: no
// team rosters (add/remove) and no insert/delete in the people directory.
let w: World;
const run = (by: number | null, sql: string) => w.as(by, sql);
const P = { loose: id(810), second: id(811), dir: id(812) };

const faculty = (user: number, team: string, f: string, on = true) =>
  run(
    U.programResp,
    `select public.set_member_faculty('${org}','${team}','${id(user)}','${f}',${on})`,
  );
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
const insertPerson = (by: number | null, pid: string) =>
  run(
    by,
    `insert into public.people(id,org_id,first_name,last_name) values('${pid}','${org}','Nuevo','Fake')`,
  );
const deletePerson = async (by: number, pid: string) =>
  (await run(by, `delete from public.people where id='${pid}' returning id`))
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
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${P.loose}','${org}','Mora','Fake'),('${P.second}','${org}','Nico','Fake'),('${P.dir}','${org}','Dir','Fake')`,
  );
  await faculty(U.programCollab, t.program, "assign");
});
afterAll(async () => await w.db.close());

describe("Integrante de Programa with «Asignar puestos»", () => {
  it("still assigns posts in every meeting (org-wide and per team)", async () => {
    expect(await w.can(U.programCollab, "assign")).toBe(true);
    expect(await w.can(U.programCollab, "assign", w.teams.music)).toBe(true);
    expect(await w.can(U.programCollab, "assign", w.teams.multimedia)).toBe(
      true,
    );
  });
  it("cannot add or remove people in a team list", async () => {
    await expect(add(U.programCollab, w.teams.music, P.loose)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await inTeam(w.teams.music, P.loose)).toBe(false);
    await add(U.musicResp, w.teams.music, P.second);
    await expect(
      remove(U.programCollab, w.teams.music, P.second),
    ).rejects.toThrow(/Forbidden/);
    expect(await inTeam(w.teams.music, P.second)).toBe(true);
    await remove(U.musicResp, w.teams.music, P.second);
  });
  it("cannot write team_memberships directly either", async () => {
    await expect(
      run(
        U.programCollab,
        `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.loose}')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });
  it("cannot insert or delete people in the directory", async () => {
    await expect(insertPerson(U.programCollab, id(813))).rejects.toThrow(
      /row-level security/,
    );
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(814)}','${org}','Borrar','Fake')`,
    );
    expect(await deletePerson(U.programCollab, id(814))).toBe(0);
  });
});

describe("other paths of the same faculty", () => {
  it("create_directory_person fails and leaves no person or receipt", async () => {
    const before = (
      await w.db.query(`select count(*)::int n from public.people`)
    ).rows[0] as { n: number };
    await expect(
      run(
        U.programCollab,
        `select public.create_directory_person('${org}','${id(820)}','{"firstName":"Zed","lastName":"Fake","active":true}'::jsonb)`,
      ),
    ).rejects.toThrow();
    const after = (
      await w.db.query(`select count(*)::int n from public.people`)
    ).rows[0] as { n: number };
    expect(after.n).toBe(before.n);
    expect(
      (await w.db.query(`select 1 from public.directory_create_receipts`)).rows,
    ).toEqual([]);
  });
  it("the faculty no longer renames or deactivates people; admin and Responsable de Programa still do", async () => {
    const denied = await run(
      U.programCollab,
      `update public.people set last_name='Fake' where id='${P.dir}' returning id`,
    );
    expect(denied.rows.length).toBe(0);
    const deactivate = await run(
      U.programCollab,
      `update public.people set active=false where id='${P.dir}' returning id`,
    );
    expect(deactivate.rows.length).toBe(0);
    for (const user of [U.admin, U.programResp]) {
      const r = await run(
        user,
        `update public.people set last_name='Ok' where id='${P.dir}' returning id`,
      );
      expect(r.rows.length).toBe(1);
    }
  });
  it("a manual org-wide assign still updates people; nobody moves a person to another organization; anon updates nothing", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.plain)}','assign'),('${org}','${id(U.plain)}','read_people')`,
    );
    const manual = await run(
      U.plain,
      `update public.people set last_name='Manual' where id='${P.dir}' returning id`,
    );
    expect(manual.rows.length).toBe(1);
    await expect(
      run(
        U.admin,
        `update public.people set org_id='${id(101)}' where id='${P.dir}'`,
      ),
    ).rejects.toThrow();
    const anon = await run(
      null,
      `update public.people set last_name='Anon' where id='${P.dir}' returning id`,
    ).catch(() => ({ rows: [] }));
    expect(anon.rows.length).toBe(0);
    await w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.plain)}' and permission in ('assign','read_people')`,
    );
  });
  it("a team-scoped faculty (Música) opens neither the directory nor other rosters", async () => {
    await run(
      U.musicResp,
      `select public.set_member_faculty('${org}','${w.teams.music}','${id(U.musicCollab)}','assign',true)`,
    );
    await expect(insertPerson(U.musicCollab, id(815))).rejects.toThrow(
      /row-level security/,
    );
    await expect(
      add(U.musicCollab, w.teams.multimedia, P.loose),
    ).rejects.toThrow(/Forbidden/);
    await expect(add(U.musicCollab, w.teams.music, P.loose)).rejects.toThrow(
      /Forbidden/,
    );
    await run(
      U.musicResp,
      `select public.set_member_faculty('${org}','${w.teams.music}','${id(U.musicCollab)}','assign',false)`,
    );
  });
  it("anon and non-members get nothing", async () => {
    await expect(insertPerson(null, id(816))).rejects.toThrow();
    await expect(
      w.as(null, `select private.has_org_roster_rights('${org}')`),
    ).rejects.toThrow();
    expect(
      (
        await w.as<{ ok: boolean }>(
          U.foreignAdmin,
          `select private.has_org_roster_rights('${org}') as ok`,
        )
      ).rows[0].ok,
    ).toBe(false);
  });
});

describe("what keeps working", () => {
  it("a loose org-wide «assign» grant (set by hand) keeps the roster and the directory", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.viewer)}','assign'),('${org}','${id(U.viewer)}','read_people')`,
    );
    await add(U.viewer, w.teams.music, P.loose);
    expect(await inTeam(w.teams.music, P.loose)).toBe(true);
    await remove(U.viewer, w.teams.music, P.loose);
    await insertPerson(U.viewer, id(817));
    // Solo Administración borra personas; «asignar» ya no alcanza.
    await expect(
      run(U.viewer, `delete from public.people where id='${id(817)}'`),
    ).rejects.toThrow(/Forbidden/);
    expect(await deletePerson(U.admin, id(817))).toBe(1);
    await w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.viewer)}' and permission in ('assign','read_people')`,
    );
  });
  it("an Integrante with «Manejar integrantes» manages the roster", async () => {
    await run(
      U.musicResp,
      `select public.set_member_faculty('${org}','${w.teams.music}','${id(U.musicCollab)}','manage_members',true)`,
    );
    await add(U.musicCollab, w.teams.music, P.loose);
    expect(await inTeam(w.teams.music, P.loose)).toBe(true);
    await remove(U.musicCollab, w.teams.music, P.loose);
    expect(await inTeam(w.teams.music, P.loose)).toBe(false);
  });
  it("the Responsable de Programa and Admin keep the roster and the directory", async () => {
    for (const who of [U.programResp, U.admin]) {
      await add(who, w.teams.music, P.loose);
      expect(await inTeam(w.teams.music, P.loose)).toBe(true);
      await remove(who, w.teams.music, P.loose);
      await insertPerson(who, P.dir.replace(/.$/, who === U.admin ? "a" : "b"));
    }
    expect(await deletePerson(U.admin, P.dir.replace(/.$/, "a"))).toBe(1);
    // El Responsable de Programa conserva la nómina y el directorio, pero ya no borra personas.
    await expect(
      run(
        U.programResp,
        `delete from public.people where id='${P.dir.replace(/.$/, "b")}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect(await deletePerson(U.admin, P.dir.replace(/.$/, "b"))).toBe(1);
  });
});
