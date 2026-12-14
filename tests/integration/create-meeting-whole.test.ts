import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, org, id } from "../helpers/e18-world";

// UX por rol 1b (13/12/2026): a single meeting is created whole or not at all,
// and one attempt never creates two. Fictitious data only.
type World = Awaited<ReturnType<typeof e18World>>;
let t: World;
const otherOrg = id(920),
  template = id(921),
  base = id(922);
let team = "";
beforeAll(async () => {
  t = await e18World();
  team = t.teams.music;
  await t.w.db.exec(`
    insert into public.organizations(id,name,slug) values('${otherOrg}','Otra iglesia','otra-entera');
    insert into public.meeting_templates(id,org_id,name) values('${template}','${org}','Domingo completo');
    insert into public.template_area_tasks(org_id,template_id,team_id,title)
      values('${org}','${template}','${team}','Probar sonido'),('${org}','${template}','${team}','Cargar letras');
    insert into public.meeting_bases(id,org_id,name,weekdays,start_local_time)
      values('${base}','${org}','Domingo','{0,1,2,3,4,5,6}','10:00');`);
});
afterAll(async () => t.w.db.close());

const q = (v: string | null) => (v === null ? "null" : `'${v}'`);
const meta = (date: string, title = "Culto dominical") =>
  JSON.stringify({
    title,
    date,
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
type Ask = {
  request: string;
  date: string;
  title?: string;
  templateId?: string | null;
  baseId?: string | null;
  force?: boolean;
  teams?: string[];
  series?: string | null;
};
const sql = ({
  request,
  date,
  title,
  templateId = template,
  baseId = null,
  force = false,
  teams = [team],
  series = null,
}: Ask) =>
  `select public.create_meeting_whole('${org}','${request}','${meta(date, title)}'::jsonb,${q(templateId)},${q(baseId)},${force},'{${teams.join(",")}}'::uuid[],true,null,${q(series)}) r`;
type Result = { duplicate: boolean; meetingId: string };
const create = async (ask: Ask, who: number = U.programResp) =>
  (await t.w.as<{ r: Result }>(who, sql(ask))).rows[0].r;
const failure = (p: Promise<unknown>) =>
  p.then(
    () => "ALLOWED",
    (e: Error) => e.message,
  );
const count = async (table: string, where = "true") =>
  (
    await t.w.db.query<{ n: number }>(
      `select count(*)::int n from ${table} where ${where}`,
    )
  ).rows[0].n;
const totals = async () => [
  await count("public.meetings"),
  await count("public.area_tasks"),
  await count("public.meeting_teams"),
  await count("public.series"),
  await count("private.meeting_create_receipts"),
];
/** Makes every insert into one table fail, for one test. */
async function breaking<T>(table: string, run: () => Promise<T>) {
  await t.w.db.exec(`
    create or replace function public.test_break() returns trigger language plpgsql as $$begin raise exception 'broken'; end$$;
    create trigger test_break before insert on ${table} for each row execute function public.test_break();`);
  try {
    return await run();
  } finally {
    await t.w.db.exec(`drop trigger test_break on ${table}`);
  }
}

describe("create_meeting_whole: all or nothing", () => {
  it.each(["public.area_tasks", "public.meeting_teams"])(
    "a failure writing %s leaves nothing behind",
    async (table) => {
      const before = await totals();
      const message = await breaking(table, () =>
        failure(
          create({
            request: id(930),
            date: "2030-02-03",
            series: "Serie que no queda",
          }),
        ),
      );
      expect(message).toMatch(/broken/);
      expect(await totals()).toEqual(before);
    },
  );

  it("creates the meeting with its tasks, its teams and the exact version", async () => {
    const made = await create({ request: id(931), date: "2030-02-10" });
    expect(made.duplicate).toBe(false);
    const where = `meeting_id='${made.meetingId}'`;
    expect(await count("public.area_tasks", where)).toBe(2);
    expect(await count("public.meeting_teams", where)).toBe(1);
    const row = await t.w.db.query<{ version: number; title: string }>(
      `select version,title from public.meetings where id='${made.meetingId}'`,
    );
    // Version 1 from the create, 2 from saving the teams.
    expect(row.rows[0]).toEqual({ version: 2, title: "Culto dominical" });
  });

  it("without template or teams keeps version 1", async () => {
    const made = await create({
      request: id(932),
      date: "2030-02-11",
      templateId: null,
      teams: [],
    });
    expect(
      await count("public.meetings", `id='${made.meetingId}' and version=1`),
    ).toBe(1);
  });
});

describe("create_meeting_whole: one attempt, one meeting", () => {
  it("the same attempt twice returns the same meeting", async () => {
    const ask = { request: id(933), date: "2030-03-03", series: "Domingos" };
    const [first, second] = await Promise.all([create(ask), create(ask)]);
    const third = await create(ask);
    expect(second.meetingId).toBe(first.meetingId);
    expect(third).toEqual({ duplicate: false, meetingId: first.meetingId });
    expect(await count("public.meetings", "date='2030-03-03'")).toBe(1);
    expect(await count("public.series", "title='Domingos'")).toBe(1);
  });

  it("the same attempt with other data is refused", async () => {
    const ask = { request: id(934), date: "2030-03-10" };
    await create(ask);
    expect(await failure(create({ ...ask, title: "Otro título" }))).toMatch(
      /Retry input changed/,
    );
    expect(await failure(create({ ...ask, teams: [] }))).toMatch(
      /Retry input changed/,
    );
    expect(await count("public.meetings", "date='2030-03-10'")).toBe(1);
  });

  it("a usual meeting asks before a second one and keeps nothing until then", async () => {
    const ask = { date: "2030-03-17", baseId: base };
    const first = await create({ ...ask, request: id(935) });
    const before = await totals();
    const second = { ...ask, request: id(936), series: "Todavía no" };
    expect(await create(second)).toEqual({
      duplicate: true,
      meetingId: first.meetingId,
    });
    expect(await totals()).toEqual(before);
    // «Crear otra reunión»: the same attempt, now insisting.
    const forced = await create({ ...second, force: true });
    expect(forced.duplicate).toBe(false);
    expect(forced.meetingId).not.toBe(first.meetingId);
    expect(await create({ ...second, force: true })).toEqual(forced);
    // Replaying the first one is not a duplicate of itself.
    expect(await create({ ...ask, request: id(935) })).toEqual(first);
  });
});

describe("create_meeting_whole: who", () => {
  const done = async (who: number, request: string, at = org) =>
    (
      await t.w.as<{ r: boolean }>(
        who,
        `select public.meeting_create_done('${at}','${request}') r`,
      )
    ).rows[0].r;

  it("another person or organization never sees or reuses an attempt", async () => {
    const request = id(937);
    const mine = await create({ request, date: "2030-04-07" });
    expect(await done(U.programResp, request)).toBe(true);
    expect(await done(U.admin, request)).toBe(false);
    expect(await done(U.foreignAdmin, request)).toBe(false);
    expect(await done(U.foreignAdmin, request, otherOrg)).toBe(false);
    const theirs = await create({ request, date: "2030-04-07" }, U.admin);
    expect(theirs.meetingId).not.toBe(mine.meetingId);
    expect(
      await failure(create({ request, date: "2030-04-07" }, U.foreignAdmin)),
    ).toMatch(/Forbidden/);
  });

  it("whoever cannot edit, and anon, are refused", async () => {
    const before = await totals();
    const ask = { request: id(938), date: "2030-04-14" };
    expect(await failure(create(ask, U.plain))).toMatch(/Forbidden/);
    expect(await failure(t.w.as(null, sql(ask)))).toMatch(/permission denied/);
    expect(
      await failure(
        t.w.as(
          null,
          `select public.meeting_create_done('${org}','${id(938)}')`,
        ),
      ),
    ).toMatch(/permission denied/);
    expect(await totals()).toEqual(before);
  });

  it("an attempt gives nothing back once the permission is gone", async () => {
    const ask = { request: id(939), date: "2030-04-21" };
    await create(ask);
    await t.w.save(U.programResp, null, []);
    try {
      expect(await failure(create(ask))).toMatch(/Forbidden/);
      expect(await done(U.programResp, ask.request)).toBe(false);
    } finally {
      await t.w.save(U.programResp, null, [
        { team: t.teams.program, level: "responsible" },
      ]);
    }
    expect(await done(U.programResp, ask.request)).toBe(true);
  });

  it("nothing from another organization gets in", async () => {
    const [foreignTemplate, foreignBase, foreignTeam] = [
      id(923),
      id(924),
      id(925),
    ];
    await t.w.db.exec(`
      insert into public.meeting_templates(id,org_id,name) values('${foreignTemplate}','${otherOrg}','Ajena');
      insert into public.meeting_bases(id,org_id,name,weekdays,start_local_time)
        values('${foreignBase}','${otherOrg}','Ajena','{0,1,2,3,4,5,6}','10:00');
      insert into public.teams(id,org_id,name) values('${foreignTeam}','${otherOrg}','Ajeno');`);
    const before = await totals();
    const ask = { request: id(940), date: "2030-04-28" };
    for (const over of [
      { templateId: foreignTemplate },
      { baseId: foreignBase },
      { teams: [foreignTeam] },
    ])
      expect(await failure(create({ ...ask, ...over }))).not.toBe("ALLOWED");
    expect(await totals()).toEqual(before);
  });

  it("the attempt table is closed to the client", async () => {
    expect(
      await failure(
        t.w.as(U.programResp, "select * from private.meeting_create_receipts"),
      ),
    ).toMatch(/permission denied/);
    const rls = await t.w.db.query<{ on: boolean }>(
      `select relrowsecurity "on" from pg_class where oid='private.meeting_create_receipts'::regclass`,
    );
    expect(rls.rows[0].on).toBe(true);
  });
});

// 14/12/2026: copying and repeating weekly keep the same promise.
describe("copy_meeting_once and create_meeting_series_once", () => {
  const options = JSON.stringify({
    structure: true,
    responsibles: true,
    songs: false,
    announcements: false,
    notes: false,
    resources: false,
  });
  const copy = async (
    source: string,
    request: string,
    date: string,
    who: number = U.programResp,
    at = org,
  ) =>
    (
      await t.w.as<{ r: { meetingId: string } }>(
        who,
        `select public.copy_meeting_once('${at}','${request}','${source}','${meta(date)}'::jsonb,'${options}'::jsonb) r`,
      )
    ).rows[0].r.meetingId;
  const weekly = async (
    request: string,
    dates: string[],
    { series = null as string | null, who = U.programResp as number } = {},
  ) =>
    (
      await t.w.as<{ r: { meetingId: string } }>(
        who,
        `select public.create_meeting_series_once('${org}','${request}','${meta(dates[0])}'::jsonb,'${template}','{${dates.join(",")}}'::date[],true,'${base}','{${team}}'::uuid[],${q(series)}) r`,
      )
    ).rows[0].r.meetingId;

  it("the same copy twice is one meeting; another attempt is another", async () => {
    const source = (await create({ request: id(950), date: "2031-01-05" }))
      .meetingId;
    const [a, b] = await Promise.all([
      copy(source, id(951), "2031-01-12"),
      copy(source, id(951), "2031-01-12"),
    ]);
    expect(b).toBe(a);
    expect(await count("public.meetings", "date='2031-01-12'")).toBe(1);
    expect(await failure(copy(source, id(951), "2031-01-19"))).toMatch(
      /Retry input changed/,
    );
    expect(await copy(source, id(952), "2031-01-12")).not.toBe(a);
  });

  it("the same weekly series twice creates each date once", async () => {
    const dates = ["2031-02-02", "2031-02-09", "2031-02-16"];
    const first = await weekly(id(953), dates, { series: "Febrero" });
    expect(await weekly(id(953), dates, { series: "Febrero" })).toBe(first);
    const where = "date between '2031-02-02' and '2031-02-16'";
    expect(
      await count("public.meetings", `${where} and base_id='${base}'`),
    ).toBe(3);
    expect(await count("public.series", "title='Febrero'")).toBe(1);
  });

  it("a failed series leaves nothing, not even the attempt", async () => {
    const before = await totals();
    const message = await breaking("public.meeting_teams", () =>
      failure(
        weekly(id(954), ["2031-03-02", "2031-03-09"], { series: "No queda" }),
      ),
    );
    expect(message).toMatch(/broken/);
    expect(await totals()).toEqual(before);
  });

  it("only whoever edits this organization can, and never across two", async () => {
    const source = (await create({ request: id(955), date: "2031-04-06" }))
      .meetingId;
    expect(
      await failure(copy(source, id(956), "2031-04-13", U.musicCollab)),
    ).toMatch(/Forbidden/);
    expect(
      await failure(copy(source, id(957), "2031-04-13", U.admin, otherOrg)),
    ).toMatch(/Forbidden/);
    expect(
      await failure(
        weekly(id(958), ["2031-04-13", "2031-04-20"], { who: U.musicCollab }),
      ),
    ).toMatch(/Forbidden/);
  });
});
