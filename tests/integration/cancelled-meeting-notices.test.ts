import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// Report 09/12/2026 (S1): a cancelled meeting no longer asks for decisions.
// confirmation_meetings does not list it and get_agenda_relevance stops marking
// «Participás» / «Mi equipo». The rehearsal audience gate of the consultation
// is kept: whoever is outside a team's rehearsal cannot read its relevance.
describe("cancelled meeting notices", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const active = id(1300),
    cancelled = id(1310),
    rehearsal = id(1320);
  const blockKey = (n: number) => id(n + 5);

  // Links to assignments are part of the revision content: they go in before
  // the revision is published (published content is immutable).
  const publish = (
    meeting: string,
    n: number,
    owner: string | null,
    withAssignment = false,
  ) => `
    insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id)
      values('${meeting}','${org}','Reunión ${n}',current_date+${(n % 100) + 7},'10:00',${owner ? `'${owner}'` : "null"});
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
      values('${id(n + 1)}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '20 days','Reunión ${n}',current_date+${(n % 100) + 7},'10:00');
    insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds,team_id,client_key)
      values('${id(n + 2)}','${org}','${id(n + 1)}','Bloque',1,600,'${x.teams.music}','${blockKey(n)}');
    ${withAssignment ? assign(meeting, n) : ""};
    update public.meeting_revisions set published_at=now() where id='${id(n + 1)}';
    update public.meetings set published_revision_id='${id(n + 1)}',status='published' where id='${meeting}'`;
  const assign = (meeting: string, n: number) => `
    insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status)
      values('${id(n + 3)}','${org}','${meeting}','${id(n + 2)}','${P.musicCollab}','${x.teams.music}','pending');
    insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${id(n + 2)}','${id(n + 3)}')`;

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`${publish(active, 1300, null, true)};
      ${publish(cancelled, 1310, null, true)};
      ${publish(rehearsal, 1320, x.teams.sound)};
      update public.meetings set status='cancelled' where id='${cancelled}'`);
  });
  afterAll(async () => await x.w.db.close());

  const relevance = async (user: number, meeting: string) =>
    (
      await x.rows(user, `select public.get_agenda_relevance('${meeting}') j`)
    )[0] as { j: { blockKey: string; mine: boolean; teamIds: string[] }[] };

  it("a non-cancelled meeting is unchanged: it is listed, mine and with its team", async () => {
    const listed = await x.rows(
      U.musicCollab,
      `select id from public.confirmation_meetings('${org}')`,
    );
    expect(listed.map((r) => (r as { id: string }).id)).toContain(active);
    const { j } = await relevance(U.musicCollab, active);
    expect(j).toEqual([
      {
        blockKey: blockKey(1300),
        mine: true,
        wholeMeeting: false,
        teamIds: [x.teams.music],
      },
    ]);
  });

  it("a cancelled meeting is absent from confirmation_meetings", async () => {
    const listed = await x.rows(
      U.musicCollab,
      `select id from public.confirmation_meetings('${org}')`,
    );
    expect(listed.map((r) => (r as { id: string }).id)).not.toContain(
      cancelled,
    );
  });

  it("a cancelled meeting returns mine=false and teamIds=[]", async () => {
    const { j } = await relevance(U.musicCollab, cancelled);
    expect(j).toEqual([
      {
        blockKey: blockKey(1310),
        mine: false,
        wholeMeeting: false,
        teamIds: [],
      },
    ]);
  });

  it("a member outside a published rehearsal's audience gets Forbidden", async () => {
    // Control: the same member does read the ordinary meeting.
    await expect(relevance(U.musicCollab, active)).resolves.toBeDefined();
    await expect(relevance(U.musicCollab, rehearsal)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(relevance(U.plain, rehearsal)).rejects.toThrow();
    // The audience (Admin here) still reads it.
    await expect(relevance(U.admin, rehearsal)).resolves.toBeDefined();
  });
});
