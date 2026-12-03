import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Owner decision (03/12/2026): the email invitation must also skip accounts for
// a Responsable, who cannot read other people's profiles.
let w: World;
const person = (n: number) => id(500 + n);

beforeAll(async () => {
  w = await World.create();
  await w.save(U.soundResp, null, [
    { team: w.teams.sound, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: w.teams.sound, level: "collaborator" },
  ]);
  // On the Sound roster: a member with account, an account that is not a member,
  // and a person without account.
  const people = [U.soundCollab, U.plain, 90];
  await w.db.exec(`
insert into public.people(id,org_id,first_name,last_name) values ${people.map((n) => `('${person(n)}','${org}','Persona ${n}','Ficticia')`).join(",")};
insert into public.team_memberships(org_id,team_id,person_id) values ${people.map((n) => `('${org}','${w.teams.sound}','${person(n)}')`).join(",")};
update public.profiles set org_id='${org}', person_id='${person(U.soundCollab)}' where user_id='${id(U.soundCollab)}';
update public.profiles set org_id='${org}', person_id='${person(U.plain)}' where user_id='${id(U.plain)}';
`);
});
afterAll(async () => await w.db.close());

const holders = async (n: number | null, team = w.teams.sound) =>
  (
    await w.as<{ person_id: string; is_member: boolean }>(
      n,
      `select person_id,is_member from public.team_invite_accounts('${team}') order by person_id`,
    )
  ).rows;

describe("team_invite_accounts", () => {
  it.each([
    ["Responsable", U.soundResp],
    ["Admin", U.admin],
  ])(
    "tells the %s which roster people already have an account",
    async (_, user) => {
      expect(await holders(user)).toEqual([
        { person_id: person(U.soundCollab), is_member: true },
        { person_id: person(U.plain), is_member: false },
      ]);
    },
  );

  it("refuses whoever does not manage the team", async () => {
    for (const user of [
      U.soundCollab,
      U.musicResp,
      U.plain,
      U.foreignAdmin,
      U.foreignResp,
    ])
      await expect(holders(user)).rejects.toThrow(/Forbidden/);
    await expect(holders(null)).rejects.toThrow(/permission denied/);
    await expect(holders(U.admin, w.foreignTeam)).rejects.toThrow(/Forbidden/);
  });

  // Hiding an account that cannot be added directly leaves no way to bring that
  // person in, so only members and approved accounts count.
  it("keeps outside accounts that are not approved on the invitation list", async () => {
    const account = `user_id='${id(U.plain)}'`;
    try {
      await w.db.exec(
        `update public.memberships set status='suspended' where org_id='${org}' and ${account}`,
      );
      expect(await holders(U.admin)).toEqual([
        { person_id: person(U.soundCollab), is_member: true },
      ]);
      await w.db.exec(`
update public.memberships set status='approved' where org_id='${org}' and ${account};
update public.profiles set approved_at=null where ${account};`);
      expect(await holders(U.admin)).toHaveLength(1);
    } finally {
      await w.db
        .exec(`update public.profiles set approved_at=now() where ${account};
update public.memberships set status='approved' where org_id='${org}' and ${account}`);
    }
  });

  it("keeps listing a suspended member and refuses a suspended caller", async () => {
    await w.db.exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.soundCollab)}'`,
    );
    expect(await holders(U.admin)).toContainEqual({
      person_id: person(U.soundCollab),
      is_member: true,
    });
    await w.db.exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.soundResp)}'`,
    );
    await expect(holders(U.soundResp)).rejects.toThrow(/Forbidden/);
  });
});
