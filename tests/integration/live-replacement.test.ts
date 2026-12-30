import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id, meeting } from "../helpers/e18-world";

// E18 T8 (S5): replacement during the meeting. «Necesita reemplazo» leaves the
// position uncovered until someone specific accepts (or a manager records a
// person without account); one proposal at a time; the original can come back.
describe("live replacement", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const role = id(950);
  let n = 0;
  /** A fresh position assigned (confirmed) to Sofía on the live meeting. */
  async function position() {
    n += 1;
    const pos = id(960 + n),
      asg = id(980 + n);
    await x.w.db.exec(`
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
        values('${pos}','${org}','${meeting}','${x.teams.music}','${role}','critical',${n});
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status,responded_at)
        values('${asg}','${org}','${meeting}','${pos}','${P.musicCollab}','${x.teams.music}','${role}','confirmed',now())`);
    return { pos, asg };
  }
  const need = async (who: number, asg: string) =>
    (
      await x.w.as<{ r: string }>(
        who,
        `select public.request_live_replacement('${asg}','Me siento mal') r`,
      )
    ).rows[0].r;
  const call = (who: number, sql: string) => x.outcome(who, `select ${sql}`);
  const head = async (pos: string) =>
    (
      await x.w.db.query<{ person_id: string; status: string }>(
        `select person_id, status::text from public.assignments where position_id='${pos}' and replaced_by_id is null`,
      )
    ).rows;
  const state = async (rq: string) =>
    (
      await x.w.db.query<{ status: string }>(
        `select status from public.live_replacements where id='${rq}'`,
      )
    ).rows[0]?.status;

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.music}','Guitarra');
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.music}','${P.plain}');`);
  });
  afterAll(async () => await x.w.db.close());

  it("is refused while the meeting is not running", async () => {
    const t = await position();
    expect(
      await call(
        U.musicCollab,
        `public.request_live_replacement('${t.asg}','x')`,
      ),
    ).toMatch(/Not live/);
    await x.w.db.exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version) values('${meeting}','${org}','${id(701)}','running',now(),1)`,
    );
  });

  it("the person asks for a replacement: the position is uncovered and managers are told", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    expect(await state(rq)).toBe("needed");
    expect(await head(t.pos)).toEqual([
      { person_id: P.musicCollab, status: "unavailable" },
    ]);
    expect(
      (await x.notices(U.musicResp, "live_replacement_needed")).length,
    ).toBe(1);
  });

  it("a stranger cannot ask, propose or answer", async () => {
    const t = await position();
    expect(
      await call(
        U.soundCollab,
        `public.request_live_replacement('${t.asg}','x')`,
      ),
    ).toMatch(/Forbidden/);
    const rq = await need(U.musicCollab, t.asg);
    expect(
      await call(
        U.soundCollab,
        `public.propose_live_replacement('${rq}','${P.plain}')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await call(U.plain, `public.respond_live_replacement('${rq}',true)`),
    ).toMatch(/Forbidden|Replacement changed/);
  });

  it("one proposal at a time, only to a team member; the proposed person is told", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    expect(
      await call(
        U.musicResp,
        `public.propose_live_replacement('${rq}','${P.soundCollab}')`,
      ),
    ).toMatch(/must belong/);
    expect(
      await call(
        U.musicResp,
        `public.propose_live_replacement('${rq}','${P.plain}')`,
      ),
    ).toBe("ALLOWED");
    expect(await state(rq)).toBe("proposed");
    expect(
      await call(
        U.musicResp,
        `public.propose_live_replacement('${rq}','${P.noAccount}')`,
      ),
    ).toMatch(/Replacement changed/);
    expect(
      (await x.notices(U.plain, "live_replacement_proposed")).length,
    ).toBeGreaterThan(0);
  });

  it("the accepted replacement covers the position, confirmed, with history", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    await call(
      U.musicResp,
      `public.propose_live_replacement('${rq}','${P.plain}')`,
    );
    expect(
      await call(U.plain, `public.respond_live_replacement('${rq}',true)`),
    ).toBe("ALLOWED");
    expect(await state(rq)).toBe("accepted");
    expect(await head(t.pos)).toEqual([
      { person_id: P.plain, status: "confirmed" },
    ]);
    expect(
      (
        await x.w.db.query(
          `select 1 from private.block_replacements where old_assignment='${t.asg}'`,
        )
      ).rows.length,
    ).toBe(1);
  });

  it("declining sends the request back to «necesita reemplazo», still uncovered", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    await call(
      U.musicResp,
      `public.propose_live_replacement('${rq}','${P.plain}')`,
    );
    expect(
      await call(U.plain, `public.respond_live_replacement('${rq}',false)`),
    ).toBe("ALLOWED");
    expect(await state(rq)).toBe("needed");
    expect((await head(t.pos))[0].status).toBe("unavailable");
  });

  it("accept and cancel at once: only one wins", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    await call(
      U.musicResp,
      `public.propose_live_replacement('${rq}','${P.plain}')`,
    );
    expect(
      await call(
        U.musicResp,
        `public.cancel_live_replacement_proposal('${rq}')`,
      ),
    ).toBe("ALLOWED");
    expect(
      await call(U.plain, `public.respond_live_replacement('${rq}',true)`),
    ).toMatch(/Forbidden|Replacement changed/);
    expect(await state(rq)).toBe("needed");
    await call(
      U.musicResp,
      `public.propose_live_replacement('${rq}','${P.plain}')`,
    );
    await call(U.plain, `public.respond_live_replacement('${rq}',true)`);
    expect(
      await call(
        U.musicResp,
        `public.cancel_live_replacement_proposal('${rq}')`,
      ),
    ).toMatch(/Replacement changed/);
    expect(await state(rq)).toBe("accepted");
  });

  it("a person without account is recorded by the manager", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    expect(
      await call(
        U.musicCollab,
        `public.record_live_replacement('${rq}','${P.noAccount}')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await call(
        U.musicResp,
        `public.record_live_replacement('${rq}','${P.noAccount}')`,
      ),
    ).toBe("ALLOWED");
    expect(await state(rq)).toBe("accepted");
    expect(await head(t.pos)).toEqual([
      { person_id: P.noAccount, status: "confirmed" },
    ]);
  });

  it("the original returns: before an answer it only cancels the need; after, who staffs the team gives it back", async () => {
    const a = await position();
    const r1 = await need(U.musicCollab, a.asg);
    expect(
      await call(U.musicCollab, `public.return_live_replacement('${r1}')`),
    ).toBe("ALLOWED");
    expect(await state(r1)).toBe("returned");
    expect(await head(a.pos)).toEqual([
      { person_id: P.musicCollab, status: "confirmed" },
    ]);
    const b = await position();
    const r2 = await need(U.musicCollab, b.asg);
    await call(
      U.musicResp,
      `public.record_live_replacement('${r2}','${P.noAccount}')`,
    );
    // Somebody already took it: the person cannot take it back alone (spec 9).
    expect(
      await call(U.musicCollab, `public.return_live_replacement('${r2}')`),
    ).toMatch(/Replacement changed/);
    expect(await state(r2)).toBe("accepted");
    expect(
      await call(U.musicResp, `public.return_live_replacement('${r2}')`),
    ).toBe("ALLOWED");
    expect(await state(r2)).toBe("returned");
    expect(await head(b.pos)).toEqual([
      { person_id: P.musicCollab, status: "confirmed" },
    ]);
    expect(
      await call(U.soundCollab, `public.return_live_replacement('${r2}')`),
    ).toMatch(/Forbidden|Replacement changed/);
  });

  it("the proposed person sees the proposal, nobody else does", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    await call(
      U.musicResp,
      `public.propose_live_replacement('${rq}','${P.plain}')`,
    );
    const mine = await x.rows(
      U.plain,
      "select * from public.my_live_replacement_proposals()",
    );
    expect(mine.map((r) => (r as { id: string }).id)).toContain(rq);
    for (const u of [U.musicResp, U.soundCollab])
      expect(
        (
          await x.rows(
            u,
            "select * from public.my_live_replacement_proposals()",
          )
        ).map((r) => (r as { id: string }).id),
      ).not.toContain(rq);
    expect(
      await x.outcome(
        null,
        "select * from public.my_live_replacement_proposals()",
      ),
    ).toMatch(/denied|permission/i);
  });

  it("a position replaced through Puestos meanwhile makes the request stale", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    const v = (
      await x.w.db.query<{ version: number }>(
        `select version from public.meetings where id='${meeting}'`,
      )
    ).rows[0].version;
    await x.w.as(
      U.musicResp,
      `select public.staff_meeting_position('${t.pos}',${v},'${P.noAccount}','${t.asg}','unavailable',(select responded_at from public.assignments where id='${t.asg}'))`,
    );
    expect(
      await call(
        U.musicResp,
        `public.record_live_replacement('${rq}','${P.plain}')`,
      ),
    ).toMatch(/Replacement changed/);
    expect(
      await call(U.musicCollab, `public.return_live_replacement('${rq}')`),
    ).toMatch(/Replacement changed/);
    expect(await state(rq)).toBe("needed");
  });

  it("the original cannot return while the replacement has its own open request", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    await call(
      U.musicResp,
      `public.record_live_replacement('${rq}','${P.plain}')`,
    );
    const second = (
      await x.w.db.query<{ id: string }>(
        `select id from public.assignments where position_id='${t.pos}' and replaced_by_id is null`,
      )
    ).rows[0].id;
    await x.w.as(
      U.musicResp,
      `select public.request_live_replacement('${second}','x')`,
    );
    expect(
      await call(U.musicResp, `public.return_live_replacement('${rq}')`),
    ).toMatch(/Replacement changed/);
  });

  it("a proposed person who left the team meanwhile cannot accept", async () => {
    const t = await position();
    const rq = await need(U.musicCollab, t.asg);
    await call(
      U.musicResp,
      `public.propose_live_replacement('${rq}','${P.plain}')`,
    );
    await x.w.db.exec(
      `update public.people set active=false where id='${P.plain}'`,
    );
    expect(
      await call(U.plain, `public.respond_live_replacement('${rq}',true)`),
    ).toMatch(/must belong/);
    await x.w.db.exec(
      `update public.people set active=true where id='${P.plain}'`,
    );
  });
});
