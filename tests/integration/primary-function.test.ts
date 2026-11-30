import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// E18 T5 (S3): each person can have a primary function per team; the person
// chooses among their own team's functions; changes are told to the other side.
describe("primary function", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const guitar = id(800),
    voice = id(801),
    mic = id(802);
  const setPrimary = (
    who: number,
    team: string,
    person: string,
    role: string | null,
  ) =>
    x.outcome(
      who,
      `select public.set_primary_function('${team}','${person}',${role ? `'${role}'` : "null"})`,
    );
  const primary = async (team: string, person: string) =>
    (
      await x.w.db.query<{ role_id: string }>(
        `select role_id from public.team_primary_functions where team_id='${team}' and person_id='${person}'`,
      )
    ).rows[0]?.role_id;

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values
        ('${guitar}','${org}','${x.teams.music}','Guitarra'),('${voice}','${org}','${x.teams.music}','Voz'),
        ('${mic}','${org}','${x.teams.sound}','Micrófono');
      insert into public.team_member_roles(org_id,team_id,person_id,role_id) values
        ('${org}','${x.teams.music}','${P.musicCollab}','${guitar}'),('${org}','${x.teams.music}','${P.musicCollab}','${voice}'),
        ('${org}','${x.teams.sound}','${P.soundCollab}','${mic}')`);
  });
  afterAll(async () => await x.w.db.close());

  it("the person picks one of their own functions in the team", async () => {
    expect(
      await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, guitar),
    ).toBe("ALLOWED");
    expect(await primary(x.teams.music, P.musicCollab)).toBe(guitar);
    expect(
      await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, voice),
    ).toBe("ALLOWED");
    expect(await primary(x.teams.music, P.musicCollab)).toBe(voice);
  });

  it("not a function of another team, nor one they do not have", async () => {
    expect(
      await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, mic),
    ).toMatch(/Invalid/);
    expect(
      await setPrimary(U.soundCollab, x.teams.music, P.soundCollab, guitar),
    ).toMatch(/Forbidden|Invalid/);
    expect(await primary(x.teams.music, P.musicCollab)).toBe(voice);
  });

  it("only the person, or who assigns in the team, changes it", async () => {
    expect(
      await setPrimary(U.soundCollab, x.teams.music, P.musicCollab, guitar),
    ).toMatch(/Forbidden/);
    expect(
      await setPrimary(U.soundResp, x.teams.music, P.musicCollab, guitar),
    ).toMatch(/Forbidden/);
    expect(
      await setPrimary(null as never, x.teams.music, P.musicCollab, guitar),
    ).not.toBe("ALLOWED");
    expect(
      await setPrimary(U.musicResp, x.teams.music, P.musicCollab, guitar),
    ).toBe("ALLOWED");
    expect(await primary(x.teams.music, P.musicCollab)).toBe(guitar);
  });

  it("an inactive person's choice is frozen, for them and for who assigns", async () => {
    await x.w.db.exec(
      `update public.people set active = false where id = '${P.musicCollab}'`,
    );
    try {
      expect(
        await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, voice),
      ).toMatch(/Forbidden/);
      expect(
        await setPrimary(U.musicResp, x.teams.music, P.musicCollab, voice),
      ).toMatch(/Forbidden/);
      expect(await primary(x.teams.music, P.musicCollab)).toBe(guitar);
    } finally {
      await x.w.db.exec(
        `update public.people set active = true where id = '${P.musicCollab}'`,
      );
    }
    // Positive control: the same call goes through once the person is active.
    expect(
      await setPrimary(U.musicResp, x.teams.music, P.musicCollab, guitar),
    ).toBe("ALLOWED");
  });

  it("the other side is told: the person when the Responsable changes it, the Responsable when the person does", async () => {
    const mine = async () =>
      (await x.notices(U.musicCollab, "primary_function_changed")).length;
    const theirs = async () =>
      (await x.notices(U.musicResp, "primary_function_changed")).length;
    const m0 = await mine(),
      t0 = await theirs();
    await setPrimary(U.musicResp, x.teams.music, P.musicCollab, voice);
    expect(await mine()).toBe(m0 + 1);
    expect(await theirs()).toBe(t0);
    await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, guitar);
    expect(await theirs()).toBe(t0 + 1);
    // Choosing the same function again changes nothing and tells nobody.
    await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, guitar);
    expect(await theirs()).toBe(t0 + 1);
    const n = (await x.notices(U.musicResp, "primary_function_changed")).at(-1);
    expect(n?.payload_json).toMatchObject({
      person: "Sofía Demo",
      role: "Guitarra",
      team: "Música",
    });
  });

  it("clearing it is allowed; losing the function from the team clears it too", async () => {
    expect(
      await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, null),
    ).toBe("ALLOWED");
    expect(await primary(x.teams.music, P.musicCollab)).toBeUndefined();
    await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, voice);
    await x.w.db.exec(
      `delete from public.team_member_roles where person_id='${P.musicCollab}' and role_id='${voice}'`,
    );
    expect(await primary(x.teams.music, P.musicCollab)).toBeUndefined();
  });

  it("my_team_functions lists only mine, with the primary mark", async () => {
    await setPrimary(U.musicCollab, x.teams.music, P.musicCollab, guitar);
    const rows = await x.rows(
      U.musicCollab,
      "select * from public.my_team_functions()",
    );
    expect(rows.map((r) => r.role_name)).toEqual(["Guitarra"]);
    expect(rows[0].is_primary).toBe(true);
    expect(
      (
        await x.rows(U.soundCollab, "select * from public.my_team_functions()")
      ).map((r) => r.role_name),
    ).toEqual(["Micrófono"]);
    expect(
      await x.outcome(null, "select * from public.my_team_functions()"),
    ).not.toBe("ALLOWED");
  });
});
