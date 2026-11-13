import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, org } from "../helpers/e18-world";

// E19 T5 (S5): habitual meeting bases (name, weekdays, time), general or owned
// by one team; asking availability from a base creates no meeting or draft.
type World = Awaited<ReturnType<typeof e18World>>;
let t: World;
beforeAll(async () => {
  t = await e18World();
});
afterAll(async () => t.w.db.close());

const sunday = (weeks: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7) + 7 * weeks + 7);
  return d.toISOString().slice(0, 10);
};
const saveBase = (
  who: number,
  name: string,
  team: string | null = null,
  weekdays = "{0}",
  start = "10:00",
  id: string | null = null,
) =>
  t.w.as<{ id: string }>(
    who,
    `select public.save_meeting_base('${org}',${id ? `'${id}'` : "null"},${team ? `'${team}'` : "null"},'${name}','${weekdays}'::smallint[],'${start}') as id`,
  );
let general = "",
  musicOwn = "";

describe("meeting bases: permissions", () => {
  it("Programa and Administración create general bases; a team Responsable cannot", async () => {
    general = (await saveBase(U.programResp, "Domingo 10:00")).rows[0].id;
    expect(
      await t.outcome(
        U.musicResp,
        `select public.save_meeting_base('${org}',null,null,'Intruso','{0}'::smallint[],'10:00')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(
        U.plain,
        `select public.save_meeting_base('${org}',null,null,'Intruso','{0}'::smallint[],'10:00')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      (await saveBase(U.admin, "Miércoles 20:00", null, "{3}", "20:00")).rows,
    ).toHaveLength(1);
  });

  it("a team Responsable creates an own base for their team only", async () => {
    musicOwn = (
      await saveBase(
        U.musicResp,
        "Ensayo de música",
        t.teams.music,
        "{4,6}",
        "19:30",
      )
    ).rows[0].id;
    expect(
      await t.outcome(
        U.musicResp,
        `select public.save_meeting_base('${org}',null,'${t.teams.sound}','Ajena','{0}'::smallint[],'10:00')`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("Programa sees a team's own base but cannot edit or archive it", async () => {
    const seen = await t.rows(
      U.programResp,
      "select name from public.meeting_bases order by name",
    );
    expect(seen.map((r) => r.name)).toContain("Ensayo de música");
    expect(
      await t.outcome(
        U.programResp,
        `select public.save_meeting_base('${org}','${musicOwn}','${t.teams.music}','Renombrada','{0}'::smallint[],'10:00')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(
        U.programResp,
        `select public.set_meeting_base_archived('${musicOwn}',true)`,
      ),
    ).toMatch(/Forbidden/);
    await saveBase(
      U.admin,
      "Ensayo de música",
      t.teams.music,
      "{4}",
      "19:00",
      musicOwn,
    );
    expect(
      (
        await t.rows(
          U.admin,
          `select weekdays::text w from public.meeting_bases where id='${musicOwn}'`,
        )
      )[0].w,
    ).toBe("{4}");
  });

  it("each Responsable sees the general bases and their own, never another team's", async () => {
    const sound = (
      await t.rows(U.soundResp, "select name from public.meeting_bases")
    ).map((r) => r.name);
    expect(sound).toContain("Domingo 10:00");
    expect(sound).not.toContain("Ensayo de música");
    const music = (
      await t.rows(U.musicResp, "select name from public.meeting_bases")
    ).map((r) => r.name);
    expect(music).toEqual(
      expect.arrayContaining(["Domingo 10:00", "Ensayo de música"]),
    );
    expect(
      await t.rows(U.plain, "select id from public.meeting_bases"),
    ).toHaveLength(0);
    expect(
      await t.rows(U.foreignAdmin, "select id from public.meeting_bases"),
    ).toHaveLength(0);
    expect(
      await t.outcome(null, "select id from public.meeting_bases"),
    ).toMatch(/permission denied/);
    expect(
      await t.outcome(
        U.admin,
        `insert into public.meeting_bases(org_id,name,weekdays,start_local_time) values('${org}','x','{0}','10:00')`,
      ),
    ).toMatch(/permission denied|row-level/);
  });

  it("validates name, weekdays and time", async () => {
    for (const bad of [
      ["", "{0}", "10:00"],
      ["Sin días", "{}", "10:00"],
      ["Día raro", "{7}", "10:00"],
      ["Repetido", "{1,1}", "10:00"],
    ])
      await expect(
        saveBase(U.programResp, bad[0], null, bad[1], bad[2]),
      ).rejects.toThrow(/Invalid base/);
  });

  it("archiving and reactivating keep the base and its history", async () => {
    await t.w.as(
      U.programResp,
      `select public.set_meeting_base_archived('${general}',true)`,
    );
    expect(
      (
        await t.rows(
          U.programResp,
          `select archived_at is not null a from public.meeting_bases where id='${general}'`,
        )
      )[0].a,
    ).toBe(true);
    await t.w.as(
      U.programResp,
      `select public.set_meeting_base_archived('${general}',false)`,
    );
    expect(
      (
        await t.rows(
          U.programResp,
          `select archived_at is not null a from public.meeting_bases where id='${general}'`,
        )
      )[0].a,
    ).toBe(false);
  });
});

describe("asking availability from a base", () => {
  const meetings = async () =>
    (
      await t.w.db.query<{ n: number }>(
        "select count(*)::int n from public.meetings",
      )
    ).rows[0].n;
  const asked = async (date: string) =>
    (
      await t.w.db.query<{ base_id: string | null }>(
        `select base_id from private.availability_requests where date='${date}' order by person_id`,
      )
    ).rows;

  it("creates the requests tagged with the base, and no meeting or draft", async () => {
    const before = await meetings();
    const date = sunday(1);
    const n = (
      await t.w.as<{ n: number }>(
        U.musicResp,
        `select public.request_availability_for_base('${general}','${t.teams.music}','{${date}}'::date[]) as n`,
      )
    ).rows[0].n;
    expect(n).toBeGreaterThan(0);
    expect(await meetings()).toBe(before);
    expect((await asked(date)).every((r) => r.base_id === general)).toBe(true);
  });

  it("refuses dates outside the base pattern, other teams and archived bases", async () => {
    const monday = new Date(sunday(2) + "T00:00:00Z");
    monday.setUTCDate(monday.getUTCDate() + 1);
    const mon = monday.toISOString().slice(0, 10);
    expect(
      await t.outcome(
        U.musicResp,
        `select public.request_availability_for_base('${general}','${t.teams.music}','{${mon}}'::date[])`,
      ),
    ).toMatch(/Invalid dates/);
    expect(
      await t.outcome(
        U.musicResp,
        `select public.request_availability_for_base('${general}','${t.teams.sound}','{${sunday(2)}}'::date[])`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(
        U.soundResp,
        `select public.request_availability_for_base('${musicOwn}','${t.teams.sound}','{${sunday(2)}}'::date[])`,
      ),
    ).toMatch(/Forbidden/);
    await t.w.as(
      U.programResp,
      `select public.set_meeting_base_archived('${general}',true)`,
    );
    expect(
      await t.outcome(
        U.musicResp,
        `select public.request_availability_for_base('${general}','${t.teams.music}','{${sunday(3)}}'::date[])`,
      ),
    ).toMatch(/Invalid base/);
    await t.w.as(
      U.programResp,
      `select public.set_meeting_base_archived('${general}',false)`,
    );
  });

  it("editing a base does not change the requests already sent", async () => {
    const date = sunday(1);
    await saveBase(
      U.programResp,
      "Domingo 11:30",
      null,
      "{0}",
      "11:30",
      general,
    );
    const rows = await t.w.db.query<{ date: string }>(
      `select date::text from private.availability_requests where base_id='${general}' and date='${date}'`,
    );
    expect(rows.rows.length).toBeGreaterThan(0);
  });
});
