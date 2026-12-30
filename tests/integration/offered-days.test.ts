import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// «Días que puedo»: a person marks the days they can serve; the team's leaders
// see them. An unmarked day is «sin informar», and a loaded absence wins.
describe("offered days", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const guitar = id(1010);
  const day = async (offset: number) =>
    (
      await x.w.db.query<{ d: string }>(
        `select ((now() at time zone 'America/Argentina/Buenos_Aires')::date+${offset})::text d`,
      )
    ).rows[0].d;
  const offer = (who: number, person: string, days: string[]) =>
    x.outcome(
      who,
      `select public.offer_days('${person}', array[${days.map((d) => `'${d}'`).join(",")}]::date[])`,
    );
  const board = async (who: number) =>
    (await x.rows(
      who,
      `select person_id, day::text, role_name, assigned from public.team_offered_days('${x.teams.music}')`,
    )) as {
      person_id: string;
      day: string;
      role_name: string | null;
      assigned: boolean;
    }[];

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values('${guitar}','${org}','${x.teams.music}','Guitarra');
      insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.music}','${P.musicCollab}','${guitar}');`);
    await x.w.as(
      U.musicCollab,
      `select public.set_primary_function('${x.teams.music}','${P.musicCollab}','${guitar}')`,
    );
  });
  afterAll(async () => await x.w.db.close());

  it("a person marks their own days and the leader sees them with the primary function", async () => {
    const d1 = await day(50);
    const d2 = await day(57);
    expect(await offer(U.musicCollab, P.musicCollab, [d1, d2, d1])).toBe(
      "ALLOWED",
    );
    const mine = await x.rows(
      U.musicCollab,
      `select day::text from public.list_offered_days('${P.musicCollab}')`,
    );
    expect(mine.map((r) => r.day)).toEqual([d1, d2]);
    const seen = (await board(U.musicResp)).filter(
      (r) => r.person_id === P.musicCollab,
    );
    expect(seen.map((r) => [r.day, r.role_name, r.assigned])).toEqual([
      [d1, "Guitarra", false],
      [d2, "Guitarra", false],
    ]);
  });

  it("marking the same day again changes nothing", async () => {
    const d = await day(50);
    await offer(U.musicCollab, P.musicCollab, [d]);
    const rows = await x.rows(
      U.musicCollab,
      `select id from public.list_offered_days('${P.musicCollab}') where day='${d}'`,
    );
    expect(rows).toHaveLength(1);
  });

  it("a loaded absence hides the day from the leaders", async () => {
    const d = await day(64);
    await offer(U.musicCollab, P.musicCollab, [d]);
    await x.w.as(
      U.musicCollab,
      `select public.add_unavailability('${P.musicCollab}','${d}','${d}',null)`,
    );
    expect((await board(U.musicResp)).some((r) => r.day === d)).toBe(false);
  });

  it("rejects past dates, empty lists and more than 31 days", async () => {
    const past = await day(-1);
    expect(await offer(U.musicCollab, P.musicCollab, [past])).toMatch(
      /Invalid dates/,
    );
    expect(
      await x.outcome(
        U.musicCollab,
        `select public.offer_days('${P.musicCollab}', '{}'::date[])`,
      ),
    ).toMatch(/Invalid dates/);
    expect(
      await x.outcome(
        U.musicCollab,
        `select public.offer_days('${P.musicCollab}', array(select (current_date+g)::date from generate_series(1,32) g))`,
      ),
    ).toMatch(/Invalid dates/);
  });

  it("nobody marks days for a person they do not manage, nor reads another team's board", async () => {
    const d = await day(71);
    expect(await offer(U.soundCollab, P.musicCollab, [d])).toMatch(/Forbidden/);
    expect(
      await x.outcome(
        U.musicCollab,
        `select * from public.team_offered_days('${x.teams.music}')`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("other teams' leaders, other organizations and anon get nothing", async () => {
    const d = await day(72);
    await offer(U.musicCollab, P.musicCollab, [d]);
    expect(await offer(U.soundResp, P.musicCollab, [d])).toMatch(/Forbidden/);
    expect(await offer(U.foreignResp, P.musicCollab, [d])).toMatch(/Forbidden/);
    for (const who of [U.soundResp, U.foreignResp]) {
      expect(
        await x.outcome(
          who,
          `select * from public.team_offered_days('${x.teams.music}')`,
        ),
      ).toMatch(/Forbidden/);
    }
    for (const sql of [
      `select public.offer_days('${P.musicCollab}', array['${d}']::date[])`,
      `select * from public.list_offered_days('${P.musicCollab}')`,
      `select * from public.team_offered_days('${x.teams.music}')`,
      `select * from private.person_offered_days`,
    ]) {
      expect(await x.outcome(null, sql)).toMatch(/permission denied/);
    }
    expect(
      await x.outcome(U.musicResp, `select * from private.person_offered_days`),
    ).toMatch(/permission denied/);
  });

  it("the person can remove their own day", async () => {
    const d = await day(78);
    await offer(U.musicCollab, P.musicCollab, [d]);
    const row = (
      await x.rows(
        U.musicCollab,
        `select id from public.list_offered_days('${P.musicCollab}') where day='${d}'`,
      )
    )[0] as { id: string };
    expect(
      await x.outcome(
        U.musicCollab,
        `select public.remove_offered_day('${row.id}')`,
      ),
    ).toBe("ALLOWED");
    expect(
      await x.outcome(
        U.soundCollab,
        `select public.remove_offered_day('${row.id}')`,
      ),
    ).toMatch(/Forbidden/);
  });
});
