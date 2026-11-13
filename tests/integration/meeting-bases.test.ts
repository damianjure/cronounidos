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

// E19 T6 (S6): create a meeting from a base. The answers asked from that base
// and date are linked to it; a second meeting from the same base and date
// warns first and never copies or moves the answers.
describe("creating a meeting from a base", () => {
  const metaFor = (date: string, title = "Domingo desde base") =>
    JSON.stringify({
      title,
      date,
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    });
  const create = (who: number, base: string, date: string, force = false) =>
    t.w.as<{ r: Record<string, unknown> }>(
      who,
      `select public.create_meeting_from_base('${org}','${base}','${metaFor(date)}'::jsonb,null,${force}) r`,
    );
  const linked = async (date: string, team: string) =>
    (
      await t.w.db.query<{ meeting_id: string | null }>(
        `select meeting_id from private.availability_requests where date='${date}' and team_id='${team}'`,
      )
    ).rows.map((r) => r.meeting_id);
  let base = "",
    other = "";
  beforeAll(async () => {
    base = (await saveBase(U.programResp, "Base A", null, "{0}", "10:00"))
      .rows[0].id;
    other = (await saveBase(U.programResp, "Base B", null, "{0}", "19:00"))
      .rows[0].id;
  });

  it("summarises the answers for a base and date before creating, and links them on create", async () => {
    const date = sunday(10);
    await t.w.as(
      U.musicResp,
      `select public.request_availability_for_base('${base}','${t.teams.music}','{${date}}'::date[])`,
    );
    const summary = (
      await t.rows(
        U.admin,
        `select public.base_answer_summary('${base}','${date}') s`,
      )
    )[0].s as { total: number; pending: number };
    expect(summary.total).toBeGreaterThan(0);
    expect(summary.pending).toBe(summary.total);
    const made = (await create(U.admin, base, date)).rows[0].r;
    expect(made.duplicate).toBe(false);
    const ids = await linked(date, t.teams.music);
    expect(new Set(ids)).toEqual(new Set([made.meetingId]));
    expect(
      (
        await t.w.db.query<{ b: string }>(
          `select base_id b from public.meetings where id='${made.meetingId}'`,
        )
      ).rows[0].b,
    ).toBe(base);
  });

  it("warns about a duplicate and, if the user insists, keeps the answers with the first meeting", async () => {
    const date = sunday(10);
    const first = (
      await t.w.db.query<{ id: string }>(
        `select id from public.meetings where base_id='${base}'`,
      )
    ).rows[0].id;
    const warned = (await create(U.admin, base, date)).rows[0].r;
    expect(warned).toMatchObject({ duplicate: true, meetingId: first });
    expect(
      (
        await t.w.db.query(
          `select 1 from public.meetings where base_id='${base}'`,
        )
      ).rows,
    ).toHaveLength(1);
    const second = (await create(U.admin, base, date, true)).rows[0].r;
    expect(second.duplicate).toBe(false);
    expect(second.meetingId).not.toBe(first);
    expect(new Set(await linked(date, t.teams.music))).toEqual(
      new Set([first]),
    );
  });

  it("answers asked from another base on the same date stay unlinked", async () => {
    const date = sunday(11);
    await t.w.as(
      U.soundResp,
      `select public.request_availability_for_base('${other}','${t.teams.sound}','{${date}}'::date[])`,
    );
    await create(U.admin, base, date);
    expect(new Set(await linked(date, t.teams.sound))).toEqual(new Set([null]));
    await create(U.admin, other, date);
    expect((await linked(date, t.teams.sound)).every((m) => m !== null)).toBe(
      true,
    );
  });

  it("a meeting created without a base still links the answers asked by date (unchanged)", async () => {
    const date = sunday(12);
    await t.w.as(
      U.musicResp,
      `select public.request_availability(${"'" + t.teams.music + "'"},'{${date}}'::date[])`,
    );
    await t.w.as(
      U.admin,
      `select public.create_editor_meeting('${org}','${metaFor(date, "Sin base")}'::jsonb,null)`,
    );
    expect((await linked(date, t.teams.music)).every((m) => m !== null)).toBe(
      true,
    );
  });

  it("warns, without blocking, when the date is outside the base pattern; refuses forbidden, archived and unknown bases", async () => {
    const monday = new Date(sunday(13) + "T00:00:00Z");
    monday.setUTCDate(monday.getUTCDate() + 1);
    const out = (await create(U.admin, base, monday.toISOString().slice(0, 10)))
      .rows[0].r;
    expect(out).toMatchObject({ duplicate: false, outsidePattern: true });
    expect(
      await t.outcome(
        U.plain,
        `select public.create_meeting_from_base('${org}','${base}','${metaFor(sunday(14))}'::jsonb,null,false)`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(
        U.admin,
        `select public.create_meeting_from_base('${org}','${musicOwn}','${metaFor(sunday(14))}'::jsonb,null,false)`,
      ),
    ).not.toMatch(/Forbidden/);
    await t.w.as(
      U.programResp,
      `select public.set_meeting_base_archived('${other}',true)`,
    );
    expect(
      await t.outcome(
        U.admin,
        `select public.create_meeting_from_base('${org}','${other}','${metaFor(sunday(14))}'::jsonb,null,false)`,
      ),
    ).toMatch(/Invalid base/);
    expect(
      await t.outcome(
        U.admin,
        `select public.create_meeting_from_base('${org}','${crypto.randomUUID()}','${metaFor(sunday(14))}'::jsonb,null,false)`,
      ),
    ).toMatch(/Invalid base/);
  });
});

// rls-reviewer on T3–T6: anon, other organizations and the team/org check.
describe("review fixes", () => {
  it("anon cannot call any base function", async () => {
    const calls = [
      `select public.save_meeting_base('${org}',null,null,'x','{0}'::smallint[],'10:00')`,
      `select public.set_meeting_base_archived('${crypto.randomUUID()}',true)`,
      `select public.request_availability_for_base('${crypto.randomUUID()}','${t.teams.music}','{2031-01-05}'::date[])`,
      `select public.create_meeting_from_base('${org}','${crypto.randomUUID()}','{}'::jsonb,null,false)`,
      `select public.base_answer_summary('${crypto.randomUUID()}','2031-01-05')`,
      `select * from public.list_task_suggestions('${crypto.randomUUID()}')`,
      `select public.template_past_deadlines('${org}','${crypto.randomUUID()}','2031-01-05')`,
    ];
    for (const sql of calls)
      expect(await t.outcome(null, sql)).toMatch(/permission denied/);
  });

  it("another organization cannot use, edit or summarise a base", async () => {
    const id = (await saveBase(U.programResp, "Base de la org")).rows[0].id;
    expect(
      await t.outcome(
        U.foreignAdmin,
        `select public.set_meeting_base_archived('${id}',true)`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(
        U.foreignAdmin,
        `select public.save_meeting_base('${org}','${id}',null,'x','{0}'::smallint[],'10:00')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(
        U.foreignAdmin,
        `select public.base_answer_summary('${id}','2031-01-05')`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("a team Responsable without editor rights cannot summarise answers", async () => {
    expect(
      await t.outcome(
        U.musicResp,
        `select public.base_answer_summary('${general}','2031-01-05')`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("a team that does not belong to the base's organization is refused", async () => {
    const foreign = crypto.randomUUID();
    await t.w.db.exec(
      `insert into public.organizations(id,name,slug) values('${foreign}','Otra','otra-e19') on conflict do nothing`,
    );
    const ft = crypto.randomUUID();
    await t.w.db.exec(
      `insert into public.teams(id,org_id,name) values('${ft}',(select id from public.organizations where slug='otra-e19'),'Equipo ajeno')`,
    );
    expect(
      await t.outcome(
        U.programResp,
        `select public.request_availability_for_base('${general}','${ft}','{${sunday(4)}}'::date[])`,
      ),
    ).toMatch(/Forbidden/);
  });
});
