import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// Owner decision 24/12/2026: a Responsable's functions in the team they lead
// are changed only by that person or by Administración. Whoever assigns in the
// team keeps changing everybody else's and keeps seeing the lead's dates.
describe("the functions of a Responsable", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const guitar = id(800),
    voice = id(801);
  const functionsOf = async (person: string) =>
    (
      await x.w.db.query<{ role_id: string }>(
        `select role_id from public.team_member_roles where team_id='${x.teams.music}' and person_id='${person}' order by 1`,
      )
    ).rows.map((r) => r.role_id);
  const list = (roles: string[]) =>
    `array[${roles.map((r) => `'${r}'`).join(",")}]::uuid[]`;
  const save = async (who: number, person: string, roles: string[]) =>
    x.outcome(
      who,
      `select public.set_person_team_functions('${org}','${x.teams.music}','${person}',${list(await functionsOf(person))},${list(roles)})`,
    );
  const primary = (who: number, person: string, role: string) =>
    x.outcome(
      who,
      `select public.set_primary_function('${x.teams.music}','${person}','${role}')`,
    );

  beforeAll(async () => {
    x = await e18World();
    const { music } = x.teams;
    await x.w.save(U.other, null, [{ team: music, level: "responsible" }]);
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values
        ('${guitar}','${org}','${music}','Guitarra'),('${voice}','${org}','${music}','Voz');
      insert into public.team_member_roles(org_id,team_id,person_id,role_id) values
        ('${org}','${music}','${P.musicResp}','${guitar}'),('${org}','${music}','${P.musicCollab}','${guitar}')`);
    await x.w.as(
      U.admin,
      `select public.set_member_faculty('${org}','${music}','${id(U.musicCollab)}','assign',true)`,
    );
  }, 120_000);
  afterAll(async () => await x.w.db.close());

  it("an Integrante who assigns does not change them", async () => {
    expect(await save(U.musicCollab, P.musicResp, [guitar, voice])).toMatch(
      /Forbidden/,
    );
    expect(await primary(U.musicCollab, P.musicResp, guitar)).toMatch(
      /Forbidden/,
    );
    expect(await functionsOf(P.musicResp)).toEqual([guitar]);
  });

  it("nor takes away the main one", async () => {
    await x.w.db.exec(
      `insert into public.team_primary_functions(org_id,team_id,person_id,role_id) values('${org}','${x.teams.music}','${P.musicResp}','${guitar}')`,
    );
    expect(
      await x.outcome(
        U.musicCollab,
        `select public.set_primary_function('${x.teams.music}','${P.musicResp}',null)`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("leading another team does not lock the ones in this team", async () => {
    await x.w.save(U.soundCollab, null, [
      { team: x.teams.sound, level: "responsible" },
    ]);
    await x.w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.music}','${P.soundCollab}')`,
    );
    expect(await save(U.musicResp, P.soundCollab, [guitar])).toBe("ALLOWED");
  });

  it("neither do another Responsable of the team nor the one of Programa", async () => {
    for (const who of [U.other, U.programResp]) {
      expect(await save(who, P.musicResp, [voice])).toMatch(/Forbidden/);
      expect(await primary(who, P.musicResp, guitar)).toMatch(/Forbidden/);
    }
    expect(await functionsOf(P.musicResp)).toEqual([guitar]);
  });

  it("nor through the table", async () => {
    const { music } = x.teams;
    expect(
      await x.outcome(
        U.musicCollab,
        `insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${music}','${P.musicResp}','${voice}')`,
      ),
    ).toMatch(/row-level security/);
    await x.outcome(
      U.musicCollab,
      `delete from public.team_member_roles where person_id='${P.musicResp}'`,
    );
    await x.outcome(
      U.musicCollab,
      `update public.team_member_roles set role_id='${voice}' where person_id='${P.musicResp}'`,
    );
    // Moving somebody else's function onto the lead is refused too.
    expect(
      await x.outcome(
        U.musicCollab,
        `update public.team_member_roles set person_id='${P.musicResp}',role_id='${voice}' where person_id='${P.musicCollab}'`,
      ),
    ).toMatch(/row-level security/);
    expect(await functionsOf(P.musicResp)).toEqual([guitar]);
  });

  it("the Responsable and Administración do", async () => {
    expect(await save(U.musicResp, P.musicResp, [guitar, voice])).toBe(
      "ALLOWED",
    );
    expect(await primary(U.musicResp, P.musicResp, voice)).toBe("ALLOWED");
    expect(await primary(U.admin, P.musicResp, guitar)).toBe("ALLOWED");
    expect(await save(U.admin, P.musicResp, [guitar])).toBe("ALLOWED");
    expect(await functionsOf(P.musicResp)).toEqual([guitar]);
  });

  it("everybody else's stay with who assigns in the team", async () => {
    // Owner decision 24/12/2026: the Integrante who assigns and the Responsable
    // de Programa save them too, although they cannot edit the team's list.
    for (const who of [
      U.musicResp,
      U.other,
      U.admin,
      U.musicCollab,
      U.programResp,
    ]) {
      expect(await save(who, P.noAccount, [voice])).toBe("ALLOWED");
      expect(await functionsOf(P.noAccount)).toEqual([voice]);
      expect(await save(who, P.noAccount, [])).toBe("ALLOWED");
      expect(await functionsOf(P.noAccount)).toEqual([]);
    }
    expect(
      await x.outcome(
        U.musicCollab,
        `insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.music}','${P.noAccount}','${voice}')`,
      ),
    ).toBe("ALLOWED");
    expect(await save(U.musicResp, P.musicCollab, [guitar, voice])).toBe(
      "ALLOWED",
    );
    expect(await primary(U.musicResp, P.musicCollab, voice)).toBe("ALLOWED");
  });

  it("who does not assign in the team saves nobody's", async () => {
    for (const who of [U.soundCollab, U.soundResp]) {
      expect(await save(who, P.noAccount, [voice])).toMatch(/Forbidden/);
    }
    expect(await functionsOf(P.noAccount)).toEqual([voice]);
  });

  it("who assigns still needs a person of the team, valid functions and a fresh list", async () => {
    const { music } = x.teams;
    const call = (person: string, expected: string[], roles: string[]) =>
      x.outcome(
        U.musicCollab,
        `select public.set_person_team_functions('${org}','${music}','${person}',${list(expected)},${list(roles)})`,
      );
    expect(await call(id(898), [], [voice])).toMatch(/Membership unavailable/);
    expect(await call(P.noAccount, [guitar], [])).toMatch(/Functions changed/);
    expect(await call(P.noAccount, [voice], [id(899)])).toMatch(
      /Invalid active team function/,
    );
    expect(await functionsOf(P.noAccount)).toEqual([voice]);
  });

  it("saving them does not open the team's list", async () => {
    const { music } = x.teams;
    for (const who of [U.musicCollab, U.programResp]) {
      expect(
        await x.outcome(
          who,
          `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${music}','${P.plain}')`,
        ),
      ).toMatch(/row-level security/);
      await x.outcome(
        who,
        `delete from public.team_memberships where team_id='${music}' and person_id='${P.noAccount}'`,
      );
    }
    const left = await x.w.db.query(
      `select 1 from public.team_memberships where team_id='${music}' and person_id='${P.noAccount}'`,
    );
    expect(left.rows).toHaveLength(1);
  });

  it("a suspended account that assigned no longer saves them", async () => {
    const status = (value: string) =>
      x.w.db.exec(
        `update public.memberships set status='${value}' where user_id='${id(U.musicCollab)}'`,
      );
    await status("suspended");
    expect(await save(U.musicCollab, P.noAccount, [])).toMatch(/Forbidden/);
    await status("approved");
    expect(await functionsOf(P.noAccount)).toEqual([voice]);
  });

  it("stepping down gives them back to who assigns", async () => {
    await x.w.save(U.musicResp, null, [
      { team: x.teams.music, level: "collaborator" },
    ]);
    expect(await save(U.other, P.musicResp, [guitar, voice])).toBe("ALLOWED");
  });
});
