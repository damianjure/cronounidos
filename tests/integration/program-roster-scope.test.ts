import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// F2.3 (faltafinal): the Responsable de Programa edits the roster of the program
// team and of `program_managed` teams that have no Responsable; nothing else.
// Administración and a manual org-level «asignar» keep every team.
let w: World;
const run = (by: number, sql: string) => w.as(by, sql);
const libre = id(500);
const P = { a: id(910), b: id(911), c: id(912), inactive: id(913) };

const rows = async (team: string, person: string) =>
  (
    await w.db.query(
      `select 1 from public.team_memberships where team_id='${team}' and person_id='${person}'`,
    )
  ).rows.length;
const clean = () =>
  w.db.exec(`delete from public.team_memberships where person_id in
    ('${P.a}','${P.b}','${P.c}','${P.inactive}')`);

// Direct insert through the RLS policy.
const insertOk = async (by: number, team: string, person = P.a) => {
  try {
    await run(
      by,
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}')`,
    );
  } catch {
    return false;
  }
  const ok = (await rows(team, person)) === 1;
  await clean();
  return ok;
};
// add_team_members RPC.
const rpcOk = async (by: number, team: string, person = P.b) => {
  try {
    await run(
      by,
      `select public.add_team_members('${org}','${team}',array['${person}']::uuid[])`,
    );
  } catch {
    return false;
  }
  const ok = (await rows(team, person)) === 1;
  await clean();
  return ok;
};
// remove_team_member RPC on a row that Administración put there (direct
// DELETE is revoked since 20261123120000).
const deleteOk = async (by: number, team: string) => {
  await w.db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${P.c}')`,
  );
  try {
    await run(
      by,
      `select public.remove_team_member('${org}','${team}','${P.c}')`,
    );
  } catch {
    /* denied */
  }
  const gone = (await rows(team, P.c)) === 0;
  await clean();
  return gone;
};
const listOk = async (by: number, team: string) =>
  (
    (
      await run(
        by,
        `select public.can_edit_team_list('${org}','${team}') as ok`,
      )
    ).rows[0] as { ok: boolean }
  ).ok;
const all = async (by: number, team: string) => [
  await insertOk(by, team),
  await rpcOk(by, team),
  await deleteOk(by, team),
  await listOk(by, team),
];

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.db.exec(
    `insert into public.teams(id,org_id,name,program_managed) values('${libre}','${org}','Libre',true);
     insert into public.people(id,org_id,first_name,last_name,active) values
       ('${P.a}','${org}','Ana','Fake',true),('${P.b}','${org}','Beto','Fake',true),
       ('${P.c}','${org}','Cora','Fake',true),('${P.inactive}','${org}','Ines','Fake',false)`,
  );
});
afterAll(async () => await w.db.close());

describe("Programa on the program team", () => {
  it("adds and removes people", async () => {
    expect(await all(U.programResp, w.teams.program)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });
});

describe("Programa on a program_managed team", () => {
  it("without a Responsable: adds and removes people (even an inactive one by the table)", async () => {
    expect(await all(U.programResp, libre)).toEqual([true, true, true, true]);
    expect(await insertOk(U.programResp, libre, P.inactive)).toBe(true);
  });
  it("once it has a Responsable, Programa loses the roster and the Responsable keeps it", async () => {
    await w.save(U.soundResp, null, [{ team: libre, level: "responsible" }]);
    expect(await all(U.programResp, libre)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(await all(U.soundResp, libre)).toEqual([true, true, true, true]);
  });
});

describe("Programa on a team with its own Responsable", () => {
  it("cannot touch the Música roster", async () => {
    expect(await all(U.programResp, w.teams.music)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(await insertOk(U.programResp, w.teams.music, P.inactive)).toBe(
      false,
    );
  });
});

describe("Programa on a team it does not run", () => {
  it("cannot touch a team that is not program_managed, even without a Responsable", async () => {
    const solo = id(501);
    await w.db.exec(
      `insert into public.teams(id,org_id,name,program_managed) values('${solo}','${org}','Suelto',false)`,
    );
    expect(await all(U.programResp, solo)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(await all(U.admin, solo)).toEqual([true, true, true, true]);
  });
});

describe("what keeps working", () => {
  it("Administración edits every roster", async () => {
    for (const team of [w.teams.program, w.teams.music, libre])
      expect(await all(U.admin, team)).toEqual([true, true, true, true]);
  });
  it("a manual org-level «asignar» edits every roster", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.viewer)}','assign')`,
    );
    for (const team of [w.teams.program, w.teams.music, libre])
      expect(await all(U.viewer, team)).toEqual([true, true, true, true]);
  });
  it("the Responsable of a team and an active-person insert still work", async () => {
    expect(await insertOk(U.musicResp, w.teams.music)).toBe(true);
    expect(await rpcOk(U.musicResp, w.teams.music)).toBe(true);
    expect(await insertOk(U.musicResp, w.teams.music, P.inactive)).toBe(false);
  });
});

// Probes from the independent verification of F2.3.
describe("independent verifier probes", () => {
  it("Programa cannot insert an inactive person into Música (RLS error)", async () => {
    await expect(
      run(
        U.programResp,
        `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${P.inactive}')`,
      ),
    ).rejects.toThrow(/row-level security/);
    expect(await rows(w.teams.music, P.inactive)).toBe(0);
  });

  it("the production special role cannot exist anymore, and a user without a program area_roles row edits no program roster", async () => {
    await expect(
      w.db.exec(
        `insert into public.special_roles(org_id,user_id,role) values('${org}','${id(U.other)}','production')`,
      ),
    ).rejects.toThrow(/special_roles_role_check/);
    expect(await all(U.other, w.teams.program)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(await all(U.other, libre)).toEqual([false, false, false, false]);
  });

  it("an area_role-sourced org-level assign without being Responsable de Programa is refused on the program team", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,source) values('${org}','${id(U.pastor)}','assign','area_role')`,
    );
    expect(await all(U.pastor, w.teams.program)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it("Programa's create_directory_person with a team that has a Responsable fails as a whole", async () => {
    const before = (
      await w.db.query<{ n: number }>(
        `select count(*)::int n from public.people`,
      )
    ).rows[0].n;
    await expect(
      run(
        U.programResp,
        `select public.create_directory_person('${org}','${id(930)}','${JSON.stringify(
          {
            firstName: "Zoe",
            lastName: "Ficticia",
            active: true,
            teams: [{ teamId: w.teams.music, roleIds: [] }],
          },
        )}'::jsonb)`,
      ),
    ).rejects.toThrow(/row-level security/);
    const after = (
      await w.db.query<{ n: number }>(
        `select count(*)::int n from public.people`,
      )
    ).rows[0].n;
    expect(after).toBe(before);
  });

  it("the Responsable of an inactive program team edits no roster", async () => {
    const free = id(502);
    await w.db.exec(
      `insert into public.teams(id,org_id,name,program_managed) values('${free}','${org}','Libre 2',true);
       update public.teams set active=false where id='${w.teams.program}'`,
    );
    try {
      for (const team of [w.teams.program, free])
        expect(await all(U.programResp, team)).toEqual([
          false,
          false,
          false,
          false,
        ]);
    } finally {
      await w.db.exec(
        `update public.teams set active=true where id='${w.teams.program}'`,
      );
    }
  });
});
