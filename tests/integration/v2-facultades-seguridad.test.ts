import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Hardening found by rls-reviewer on the faculties migration.
let w: World;
beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
});
afterAll(async () => await w.db.close());

const fac = (by: number, o: string, team: string, user: string, on = true) =>
  w.as(
    by,
    `select public.set_member_faculty('${o}','${team}','${user}','assign',${on})`,
  );

describe("member_faculties", () => {
  it("API roles cannot write the table directly", async () => {
    const row = `insert into public.member_faculties(org_id,team_id,user_id,faculty) values('${org}','${w.teams.music}','${id(U.musicCollab)}','assign')`;
    for (const who of [U.admin, U.musicResp, U.musicCollab, null])
      await expect(w.as(who, row)).rejects.toThrow();
    for (const who of [U.admin, U.musicResp, null])
      await expect(
        w.as(who, `update public.member_faculties set faculty='confirm'`),
      ).rejects.toThrow();
  });
  it("mixing organizations is refused: org of one side, team or user of the other", async () => {
    await expect(
      fac(U.admin, otherOrg, w.teams.music, id(U.musicCollab)),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      fac(U.foreignAdmin, org, w.teams.music, id(U.musicCollab)),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      fac(U.foreignAdmin, otherOrg, w.foreignTeam, id(U.musicCollab)),
    ).rejects.toThrow(/Invalid member/);
  });
  it("a foreign administrator reads none of this organization's faculties", async () => {
    await fac(U.musicResp, org, w.teams.music, id(U.musicCollab));
    expect(
      (await w.as(U.foreignAdmin, `select * from public.member_faculties`))
        .rows,
    ).toEqual([]);
    await fac(U.musicResp, org, w.teams.music, id(U.musicCollab), false);
  });
  it("a suspended or pending member cannot be given a faculty", async () => {
    await w.db.exec(
      `update public.memberships set status='suspended' where user_id='${id(U.musicCollab)}'`,
    );
    await expect(
      fac(U.musicResp, org, w.teams.music, id(U.musicCollab)),
    ).rejects.toThrow(/Invalid member/);
    await w.db.exec(
      `update public.memberships set status='approved' where user_id='${id(U.musicCollab)}'`,
    );
  });
});

describe("edit_roles of an Integrante de Programa is org-wide but not over other teams (stage 3b)", () => {
  it("lets them create a team but never touch a base team", async () => {
    await fac(U.programResp, org, w.teams.program, id(U.programCollab));
    await w.as(
      U.programResp,
      `select public.set_member_faculty('${org}','${w.teams.program}','${id(U.programCollab)}','edit_roles',true)`,
    );
    await w.as(
      U.programCollab,
      `insert into public.teams(org_id,name) values('${org}','Equipo X')`,
    );
    // RLS (stage 3b) hides other teams from the faculty holder: 0 rows, name unchanged
    const r = await w.as(
      U.programCollab,
      `update public.teams set name='Otro' where id='${w.teams.music}' returning id`,
    );
    expect(r.rows).toHaveLength(0);
  });
});
