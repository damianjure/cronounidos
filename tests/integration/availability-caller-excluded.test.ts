import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org } from "../helpers/e18-world";

// Whoever sends the availability question is not asked it, and the leader's
// board says which people have no account (they cannot answer for themselves).
describe("availability asked by the leader", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const day = async (offset: number) =>
    (
      await x.w.db.query<{ d: string }>(
        `select (current_date+${offset})::text d`,
      )
    ).rows[0].d;
  const asked = async (d: string) =>
    (
      await x.w.db.query<{ person_id: string }>(
        `select person_id from private.availability_requests where date='${d}' order by person_id`,
      )
    ).rows.map((r) => r.person_id);

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("does not ask the person who sends the question, and asks the rest", async () => {
    const d = await day(51);
    expect(
      await x.outcome(
        U.musicResp,
        `select public.request_availability('${x.teams.music}',array['${d}']::date[])`,
      ),
    ).toBe("ALLOWED");
    expect(await asked(d)).toEqual([P.musicCollab, P.noAccount].sort());
  });

  it("leaves the sender out even when the list names them", async () => {
    const d = await day(52);
    expect(
      await x.outcome(
        U.musicResp,
        `select public.request_availability('${x.teams.music}',array['${d}']::date[],array['${P.musicResp}','${P.musicCollab}']::uuid[])`,
      ),
    ).toBe("ALLOWED");
    expect(await asked(d)).toEqual([P.musicCollab]);
  });

  it("the habitual-meeting variant leaves the sender out too", async () => {
    const d = await day(53);
    const base = "00000000-0000-4000-8000-0000000000b1";
    await x.w.db.exec(
      `insert into public.meeting_bases(id,org_id,team_id,name,weekdays,start_local_time)
       values('${base}','${org}','${x.teams.music}','Ensayo',array[extract(dow from date '${d}')::smallint],'19:00')`,
    );
    expect(
      await x.outcome(
        U.musicResp,
        `select public.request_availability_for_base('${base}','${x.teams.music}',array['${d}']::date[])`,
      ),
    ).toBe("ALLOWED");
    expect(await asked(d)).toEqual([P.musicCollab, P.noAccount].sort());
  });

  it("the board marks who has no account", async () => {
    const d = await day(51);
    const rows = await x.rows(
      U.musicResp,
      `select person_id, has_account from public.team_availability('${x.teams.music}', array['${d}']::date[])`,
    );
    const byPerson = Object.fromEntries(
      rows.map((r) => [r.person_id as string, r.has_account as boolean]),
    );
    expect(byPerson[P.musicCollab]).toBe(true);
    expect(byPerson[P.noAccount]).toBe(false);
  });

  it("the recreated board stays closed to anon and to people who cannot ask", async () => {
    const d = await day(51);
    const call = `select * from public.team_availability('${x.teams.music}', array['${d}']::date[])`;
    expect(await x.outcome(null, call)).toMatch(/permission denied/);
    expect(await x.outcome(U.soundResp, call)).toMatch(/Forbidden/);
    expect(await x.outcome(U.musicCollab, call)).toMatch(/Forbidden/);
  });
});
