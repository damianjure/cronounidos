import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Speed work of 26/12/2026: the usual time zone is accepted without reading
// `pg_timezone_names`, which opens every time zone file of the server. Any other
// name must still be checked against that list.
let w: World;
const USUAL = "America/Argentina/Buenos_Aires";
beforeAll(async () => {
  w = await World.create();
});
afterAll(async () => await w.db.close());

const meeting = (n: number, zone: string) =>
  w.db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time,timezone) values('${id(n)}','${org}','Ficticia','2031-03-02','10:00',${zone})`,
  );
const create = (zone: string) =>
  w.as(
    U.admin,
    `select public.create_editor_meeting('${org}','${JSON.stringify({
      title: "Ficticia",
      date: "2031-04-06",
      startLocalTime: "10:00",
      timezone: zone,
      meetingTypeId: null,
      seriesId: null,
    })}'::jsonb,null)`,
  );

describe("the time zone of a meeting", () => {
  it("the three functions look the list up only for another zone", async () => {
    const { rows } = await w.db.query<{ name: string; first: boolean }>(
      `select p.proname as name,
         p.prosrc ~ 'timezone''? is distinct from ''${USUAL}'' and not exists\\(select 1 from pg_catalog.pg_timezone_names' as first
       from pg_proc p where p.pronamespace = 'private'::regnamespace and p.prosrc like '%pg_timezone_names%' order by 1`,
    );
    expect(rows).toEqual([
      { name: "validate_meeting", first: true },
      { name: "validate_revision", first: true },
      { name: "write_editor_revision", first: true },
    ]);
  });

  it("accepts the usual one and any other of the list", async () => {
    await meeting(501, `'${USUAL}'`);
    await meeting(502, "'America/Montevideo'");
    await create(USUAL);
    await create("America/Montevideo");
    const { rows } = await w.db.query<{ zone: string; n: number }>(
      `select timezone as zone, count(*)::int as n from public.meetings group by 1 order by 1`,
    );
    expect(rows).toEqual([
      { zone: USUAL, n: 2 },
      { zone: "America/Montevideo", n: 2 },
    ]);
  });

  it.each([
    ["a made-up one", "Marte/Olimpo"],
    ["the usual one in lower case", USUAL.toLowerCase()],
    ["an empty one", ""],
  ])("rejects %s when saving and in the table", async (_what, zone) => {
    await expect(create(zone)).rejects.toThrow(/Invalid IANA timezone/);
    await expect(meeting(503, `'${zone}'`)).rejects.toThrow(
      /Invalid IANA timezone/,
    );
  });

  it.each([["Marte/Olimpo"], [null]])(
    "rejects %s when saving an existing meeting, by either path",
    async (zone) => {
      const { rows } = await w.db.query<{ id: string }>(
        `select id from public.meetings where timezone='America/Montevideo' order by id limit 1`,
      );
      const created = rows[0].id;
      const meta = {
        title: "Ficticia",
        date: "2031-04-06",
        startLocalTime: "10:00",
        timezone: zone,
        meetingTypeId: null,
        seriesId: null,
      };
      // The editor's own check, before the table's.
      await expect(
        w.as(
          U.admin,
          `select public.save_editor_snapshot('${created}',1,'${JSON.stringify(meta)}'::jsonb,'[]'::jsonb)`,
        ),
      ).rejects.toThrow(/Invalid IANA timezone/);
      // And the table's.
      await expect(
        w.db.query(
          `insert into public.meeting_revisions(org_id,meeting_id,revision,scheduled_start,title,local_date,start_local_time,timezone,created_by) values($1,$2,99,'2031-04-06T13:00:00Z','Ficticia','2031-04-06','10:00',$3,$4)`,
          [org, created, zone, id(U.admin)],
        ),
      ).rejects.toThrow(/Invalid IANA timezone/);
    },
  );

  it("rejects a meeting left without one", async () => {
    await expect(meeting(504, "null")).rejects.toThrow(/Invalid IANA timezone/);
  });
});

it("keeps owner, grants, security and settings of the three functions", async () => {
  const before = await World.create(
    0,
    "20270218131800_zona_sin_leer_la_lista.sql",
  );
  const facts = async (world: World) =>
    (
      await world.db.query(
        `select p.oid::regprocedure::text as name, p.proowner::regrole::text as owner,
           p.proacl::text as grants, p.prosecdef, p.proconfig, p.provolatile,
           (select count(*)::int from pg_trigger t where t.tgfoid=p.oid) as triggers
         from pg_proc p where p.pronamespace='private'::regnamespace
           and p.proname in ('validate_meeting','validate_revision','write_editor_revision') order by 1`,
      )
    ).rows;
  try {
    const old = await facts(before);
    expect(old).toHaveLength(3);
    expect(await facts(w)).toEqual(old);
  } finally {
    await before.db.close();
  }
  // Rebuilds the database: under a loaded full run it has taken 48 s.
}, 120_000);
