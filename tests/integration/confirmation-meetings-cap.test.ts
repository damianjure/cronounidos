import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// confirmation_meetings caps its answer at 100 rows. It used to order oldest
// first, so an organisation with 100 past meetings that still carried a
// confirmable assignment never saw its upcoming ones in /respuestas. The
// upcoming meetings must come first, then the most recent past ones.
describe("confirmation_meetings cap", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const PAST = 100;
  const BASE = 5000;
  const future = id(BASE + 9);
  // One uuid per (meeting number g, kind k), matching the helper `id`.
  const uid = (g: string, k: number) =>
    `'97000000-0000-4000-8000-' || lpad((${BASE} + ${g} * 10 + ${k})::text, 12, '0')`;

  beforeAll(async () => {
    x = await e18World();
    // g = 0 is the upcoming meeting; g = 1..100 are past ones (oldest = 100).
    const gen = `generate_series(0, ${PAST}) g`;
    const date = `case when g = 0 then current_date + 30 else current_date - 10 - g end`;
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time)
        select (${uid("g", 9)})::uuid,'${org}','Reunión '||g,${date},'10:00' from ${gen};
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        select (${uid("g", 1)})::uuid,'${org}',(${uid("g", 9)})::uuid,1,'${id(U.admin)}',(${date})::timestamptz,'Reunión '||g,${date},'10:00' from ${gen};
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds,team_id,client_key)
        select (${uid("g", 2)})::uuid,'${org}',(${uid("g", 1)})::uuid,'Bloque',1,600,'${x.teams.music}',(${uid("g", 5)})::uuid from ${gen};
      insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status)
        select (${uid("g", 3)})::uuid,'${org}',(${uid("g", 9)})::uuid,(${uid("g", 2)})::uuid,'${P.musicCollab}','${x.teams.music}','pending' from ${gen};
      insert into public.block_assignment_links(org_id,block_id,assignment_id)
        select '${org}',(${uid("g", 2)})::uuid,(${uid("g", 3)})::uuid from ${gen};
      update public.meeting_revisions set published_at=now() where id in (select (${uid("g", 1)})::uuid from ${gen});
      update public.meetings m set published_revision_id=(${uid("g", 1)})::uuid,status='published'
        from ${gen} where m.id=(${uid("g", 9)})::uuid;`);
  }, 120_000);
  afterAll(async () => await x.w.db.close());

  const listed = async () =>
    (
      await x.rows(
        U.musicCollab,
        `select id, date::text as date from public.confirmation_meetings('${org}')`,
      )
    ).map((r) => r as { id: string; date: string });

  it("lists the upcoming meeting even when 100 past ones are also pending", async () => {
    const rows = await listed();
    expect(rows.map((r) => r.id)).toContain(future);
  });

  it("answers at most 100 rows, upcoming first, then the most recent past ones", async () => {
    const rows = await listed();
    expect(rows).toHaveLength(100);
    expect(rows[0].id).toBe(future);
    const dates = rows.slice(1).map((r) => r.date);
    // The oldest past meeting (g = 100) is the one left out.
    expect(dates).toEqual([...dates].sort().reverse());
  });
});
