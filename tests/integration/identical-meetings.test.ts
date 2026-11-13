import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, org, id, meeting } from "../helpers/e18-world";

// E18 T9 (S6): before creating a meeting, same-start meetings are «identical»
// (choose one) and a start inside another meeting is a «partial» overlap
// (allowed, with a warning).
describe("meeting overlaps at creation", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  let day: string;
  const other = id(990);
  beforeAll(async () => {
    x = await e18World();
    day = (
      await x.w.db.query<{ d: string }>(`select (current_date+14)::text d`)
    ).rows[0].d;
    // A second meeting the same day: 13:00 with one hour-long block (13:00–14:00).
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${other}','${org}','Tarde','${day}','13:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${id(991)}','${org}','${other}',1,'${id(U.admin)}',('${day}'::date+time '16:00')::timestamptz,'Tarde','${day}','13:00');
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds) values('${id(992)}','${org}','${id(991)}','Bloque',1,3600);
      update public.meetings set draft_revision_id='${id(991)}' where id='${other}'`);
  });
  afterAll(async () => await x.w.db.close());
  const find = async (who: number, date: string, start: string) =>
    (await x.rows(
      who,
      `select id, kind from public.meeting_time_overlaps('${org}','${date}','${start}')`,
    )) as { id: string; kind: string }[];

  it("same date and start is identical", async () => {
    expect(await find(U.admin, day, "10:00")).toEqual([
      { id: meeting, kind: "identical" },
    ]);
  });
  it("a start inside another meeting is a partial overlap", async () => {
    expect(await find(U.admin, day, "13:30")).toEqual([
      { id: other, kind: "partial" },
    ]);
  });
  it("a start after another meeting ends, or another day, has no overlap", async () => {
    expect(await find(U.admin, day, "14:00")).toEqual([]);
    expect(await find(U.admin, day, "09:00")).toEqual([]);
    expect(await find(U.admin, "2031-01-01", "10:00")).toEqual([]);
  });
  it("cancelled meetings do not count", async () => {
    await x.w.db.exec(
      `update public.meetings set status='cancelled' where id='${other}'`,
    );
    expect(await find(U.admin, day, "13:00")).toEqual([]);
    await x.w.db.exec(
      `update public.meetings set status='draft' where id='${other}'`,
    );
  });
  it("only people who plan can ask; anon cannot", async () => {
    expect(
      await x.outcome(
        U.plain,
        `select * from public.meeting_time_overlaps('${org}','${day}','10:00')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await x.outcome(
        null,
        `select * from public.meeting_time_overlaps('${org}','${day}','10:00')`,
      ),
    ).toMatch(/denied|permission/i);
  });
});
