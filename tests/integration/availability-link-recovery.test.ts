import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id, meeting } from "../helpers/e18-world";

// E18 T10 (S7): availability answers that did not link to the meeting when it
// was created are recovered later: retrying is idempotent and partial recovery
// keeps what was already linked.
describe("availability link recovery", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  let day: string;
  const rq = (n: number) => id(1100 + n);
  beforeAll(async () => {
    x = await e18World();
    day = (
      await x.w.db.query<{ d: string }>(`select (current_date+14)::text d`)
    ).rows[0].d;
    await x.w.db.exec(`
      insert into private.availability_requests(id,org_id,team_id,person_id,date,response,meeting_id) values
        ('${rq(1)}','${org}','${x.teams.music}','${P.musicCollab}','${day}','can',null),
        ('${rq(2)}','${org}','${x.teams.music}','${P.musicResp}','${day}','cannot',null),
        ('${rq(3)}','${org}','${x.teams.sound}','${P.soundCollab}','${day}','can','${meeting}'),
        ('${rq(4)}','${org}','${x.teams.music}','${P.plain}','${day}',null,null)`);
  });
  afterAll(async () => await x.w.db.close());
  const linked = async () =>
    (
      await x.w.db.query<{ id: string; meeting_id: string | null }>(
        `select id, meeting_id from private.availability_requests where date='${day}' order by id`,
      )
    ).rows;
  const status = async (who: number) =>
    (
      await x.rows(
        who,
        `select * from public.availability_link_status('${meeting}')`,
      )
    )[0] as { pending: number };

  it("counts what is still unlinked for the meeting day", async () => {
    expect((await status(U.admin)).pending).toBe(3);
  });
  it("retrying links the unlinked ones and keeps the linked", async () => {
    const r = (
      await x.rows(
        U.admin,
        `select * from public.retry_availability_link('${meeting}')`,
      )
    )[0] as { linked: number; pending: number };
    expect(r).toEqual({ linked: 3, pending: 0 });
    expect((await linked()).every((l) => l.meeting_id === meeting)).toBe(true);
  });
  it("retrying twice does not duplicate or change anything", async () => {
    const before = await linked();
    const r = (
      await x.rows(
        U.admin,
        `select * from public.retry_availability_link('${meeting}')`,
      )
    )[0] as { linked: number };
    expect(r.linked).toBe(0);
    expect(await linked()).toEqual(before);
  });
  it("does not take a request already linked to another meeting", async () => {
    const other = id(1190);
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${other}','${org}','Otra','${day}','18:00');
      update private.availability_requests set meeting_id='${other}' where id='${rq(1)}'`);
    await x.rows(
      U.admin,
      `select * from public.retry_availability_link('${meeting}')`,
    );
    expect((await linked()).find((l) => l.id === rq(1))?.meeting_id).toBe(
      other,
    );
  });
  it("only people who plan or assign can ask or retry; anon cannot", async () => {
    expect(
      await x.outcome(
        U.plain,
        `select * from public.availability_link_status('${meeting}')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await x.outcome(
        U.plain,
        `select * from public.retry_availability_link('${meeting}')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await x.outcome(
        U.musicResp,
        `select * from public.retry_availability_link('${meeting}')`,
      ),
    ).toBe("ALLOWED");
    expect(
      await x.outcome(
        null,
        `select * from public.retry_availability_link('${meeting}')`,
      ),
    ).toMatch(/denied|permission/i);
  });
  it("a team manager only recovers their own team's answers", async () => {
    await x.w.db.exec(
      `update private.availability_requests set meeting_id=null where date='${day}' and id in ('${rq(2)}','${rq(3)}')`,
    );
    const r = (
      await x.rows(
        U.soundResp,
        `select * from public.retry_availability_link('${meeting}')`,
      )
    )[0] as { linked: number; pending: number };
    expect(r.linked).toBe(1); // only the sound request (rq 3)
    expect((await linked()).find((l) => l.id === rq(2))?.meeting_id).toBeNull();
  });
});
