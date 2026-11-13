import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// E18 T14 (S12): the person confirms the whole meeting once and answers specific
// activities separately: each answer touches only the assignments it lists.
describe("confirming the meeting and specific activities separately", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const role = id(1200),
    pos = id(1201),
    posAsg = id(1202),
    block = id(1203),
    blockAsg = id(1204),
    meeting = id(1210),
    rev = id(1211);
  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo 2',current_date+15,'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '15 days','Domingo 2',current_date+15,'10:00');
      insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.music}','Guitarra');
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds,team_id) values('${block}','${org}','${rev}','Testimonio',1,600,'${x.teams.music}');
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${pos}','${org}','${meeting}','${x.teams.music}','${role}','critical',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${posAsg}','${org}','${meeting}','${pos}','${P.musicCollab}','${x.teams.music}','${role}','pending');
      insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,status) values('${blockAsg}','${org}','${meeting}','${block}','${P.musicCollab}','${x.teams.music}','pending');
      insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${block}','${blockAsg}');
      update public.meeting_revisions set published_at=now() where id='${rev}';
      update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}'`);
  });
  afterAll(async () => await x.w.db.close());
  const row = async (asg: string) =>
    (
      await x.w.db.query<{ status: string; responded_at: string | null }>(
        `select status::text, responded_at::text from public.assignments where id='${asg}'`,
      )
    ).rows[0];
  const answer = async (asg: string, status: string, reason = "null") => {
    const r = await row(asg);
    return x.outcome(
      U.musicCollab,
      `select public.respond_assignments('${meeting}','${P.musicCollab}','${status}','${JSON.stringify([{ id: asg, status: r.status, respondedAt: r.responded_at ? new Date(r.responded_at + "Z").toISOString() : null }])}'::jsonb,${reason})`,
    );
  };

  it("the payload tells the meeting post from the specific activity", async () => {
    const r = (
      await x.rows(
        U.musicCollab,
        `select public.get_meeting_confirmations('${meeting}') j`,
      )
    )[0] as {
      j: { assignments: { id: string; activity: string }[] };
    };
    const by = Object.fromEntries(
      r.j.assignments.map((a) => [a.id, a.activity]),
    );
    expect(by[posAsg]).toBe("Puesto de la reunión");
    expect(by[blockAsg]).toBe("Testimonio");
  });

  it("confirming the meeting post does not confirm the specific activity", async () => {
    expect(await answer(posAsg, "confirmed")).toBe("ALLOWED");
    expect((await row(posAsg)).status).toBe("confirmed");
    expect((await row(blockAsg)).status).toBe("pending");
  });

  it("declining the activity does not withdraw the meeting confirmation", async () => {
    expect(
      await answer(blockAsg, "unavailable", "'No puedo dar el testimonio'"),
    ).toBe("ALLOWED");
    expect((await row(blockAsg)).status).toBe("unavailable");
    expect((await row(posAsg)).status).toBe("confirmed");
  });

  it("coverage counts each one on its own", async () => {
    const view = (
      await x.rows(
        U.admin,
        `select public.get_meeting_staffing('${meeting}') j`,
      )
    )[0] as {
      j: {
        teams: { positions: { assignment: { status: string } | null }[] }[];
      };
    };
    const statuses = view.j.teams.flatMap((t) =>
      t.positions.map((p) => p.assignment?.status),
    );
    expect(statuses).toContain("confirmed");
    const blocks = (
      await x.rows(U.admin, `select public.get_block_staffing('${meeting}') j`)
    )[0] as {
      j: { status: string }[];
    };
    expect(blocks.j.map((b) => b.status)).toEqual(["unavailable"]);
  });

  it("a person cannot answer for someone else's activity", async () => {
    expect(
      await x.outcome(
        U.soundCollab,
        `select public.respond_assignments('${meeting}','${P.musicCollab}','confirmed','[{"id":"${blockAsg}","status":"unavailable","respondedAt":null}]'::jsonb,null)`,
      ),
    ).toMatch(/Forbidden|conflict/i);
  });
});
