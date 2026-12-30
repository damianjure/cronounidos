import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P } from "../helpers/e18-world";

// Mi servicio › Disponibilidad: «puedo» and «no puedo» are saved together, and
// a day holds one answer only.
describe("day answers", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  let d: string[];
  const list = (days: string[]) =>
    `array[${days.map((day) => `'${day}'`).join(",")}]::date[]`;
  const save = (
    who: number | null,
    can: string[],
    cannot: string[] = [],
    clear: string[] = [],
    person: string = P.musicCollab,
  ) =>
    x.outcome(
      who,
      `select public.set_day_answers('${person}', ${list(can)}, ${list(cannot)}, ${list(clear)})`,
    );
  const block = (from: string, to: string, note = "") =>
    x.w.as(
      U.musicCollab,
      `select public.add_unavailability('${P.musicCollab}','${from}','${to}','${note}')`,
    );
  const answers = async () => ({
    can: (
      await x.rows(
        U.musicCollab,
        `select day::text from public.list_offered_days('${P.musicCollab}')`,
      )
    ).map((r) => r.day),
    cannot: (
      await x.rows(
        U.musicCollab,
        `select starts_on::text s, ends_on::text e, note from public.list_unavailability('${P.musicCollab}')`,
      )
    ).map((r) => [r.s, r.e, r.note]),
  });

  beforeAll(async () => {
    x = await e18World();
    d = (
      await x.w.db.query<{ d: string }>(
        `select (current_date + g)::text d from generate_series(0, 70) g`,
      )
    ).rows.map((r) => r.d);
  });
  beforeEach(async () => {
    await x.w.db.exec(
      `delete from private.person_offered_days; delete from public.person_unavailability;`,
    );
  });
  afterAll(async () => await x.w.db.close());

  it("saves both answers in one call", async () => {
    expect(await save(U.musicCollab, [d[7], d[21]], [d[14]])).toBe("ALLOWED");
    expect(await answers()).toEqual({
      can: [d[7], d[21]],
      cannot: [[d[14], d[14], null]],
    });
  });

  it("changing or clearing a day leaves a single answer", async () => {
    await save(U.musicCollab, [d[7], d[21]], [d[14]]);
    await save(U.musicCollab, [d[14]], [d[7]], [d[21]]);
    expect(await answers()).toEqual({
      can: [d[14]],
      cannot: [[d[7], d[7], null]],
    });
    await save(U.musicCollab, [], [], [d[7], d[14]]);
    expect(await answers()).toEqual({ can: [], cannot: [] });
  });

  it("repeating «no puedo» keeps the note and adds no second row", async () => {
    await block(d[14], d[14], "Viaje");
    await save(U.musicCollab, [], [d[14]]);
    expect((await answers()).cannot).toEqual([[d[14], d[14], "Viaje"]]);
  });

  it("a day inside a trip is refused and nothing else is saved", async () => {
    await block(d[10], d[20]);
    for (const [can, clear] of [
      [[d[7], d[14]], []],
      [[d[7]], [d[14]]],
    ])
      expect(await save(U.musicCollab, can, [d[28]], clear)).toMatch(
        /Person unavailable/,
      );
    expect(await answers()).toEqual({
      can: [],
      cannot: [[d[10], d[20], null]],
    });
  });

  it("rejects the same day twice, no days, past days and too many", async () => {
    const past = (
      await x.w.db.query<{ d: string }>(
        `select ((now() at time zone 'America/Argentina/Buenos_Aires')::date - 1)::text d`,
      )
    ).rows[0].d;
    for (const args of [
      [[d[7]], [d[7]]],
      [[d[7], d[7]], []],
      [[], []],
      [[past], []],
      [d.slice(0, 63), []],
    ])
      expect(await save(U.musicCollab, args[0], args[1])).toMatch(
        /Invalid dates/,
      );
    expect(
      await x.outcome(
        U.musicCollab,
        `select public.set_day_answers('${P.musicCollab}', array[current_date + 367], null, null)`,
      ),
    ).toMatch(/Invalid dates/);
    expect(await save(U.musicCollab, d.slice(0, 62))).toBe("ALLOWED");
  });

  it("only whoever manages the person: not teammates of other teams, other organizations nor anon", async () => {
    expect(await save(U.musicResp, [d[7]])).toBe("ALLOWED");
    for (const who of [U.soundCollab, U.soundResp, U.foreignResp])
      expect(await save(who, [d[14]])).toMatch(/Forbidden/);
    expect(await save(null, [d[14]])).toMatch(/permission denied/);
    expect((await answers()).can).toEqual([d[7]]);
  });

  it("«no puedo» on a day of a trip keeps the trip and drops the old «puedo»", async () => {
    await save(U.musicCollab, [d[14]]);
    await block(d[10], d[20], "Viaje");
    expect(await save(U.musicCollab, [], [d[14]])).toBe("ALLOWED");
    expect(await answers()).toEqual({
      can: [],
      cannot: [[d[10], d[20], "Viaje"]],
    });
  });

  it("never touches somebody else's days", async () => {
    await save(U.soundCollab, [d[7]], [d[14]], [], P.soundCollab);
    await save(U.musicCollab, [], [d[7]], [d[14]]);
    const other = await x.rows(
      U.soundCollab,
      `select day::text from public.list_offered_days('${P.soundCollab}')`,
    );
    expect(other.map((r) => r.day)).toEqual([d[7]]);
    expect(
      await x.rows(
        U.soundCollab,
        `select id from public.list_unavailability('${P.soundCollab}')`,
      ),
    ).toHaveLength(1);
  });
});
