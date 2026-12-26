import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, P, U, id, org } from "../helpers/e18-world";

// S13: «Puedo» for the day and later «No puedo» to a post of that team in that
// meeting: assigned again there, the person is asked, not confirmed for them.
let x: Awaited<ReturnType<typeof e18World>>;
let seq = 0;
const db = () => x.w.db;
beforeAll(async () => {
  x = await e18World();
  await db().exec(
    `insert into public.roles(id,org_id,team_id,name) values
      ('${id(910)}','${org}','${x.teams.music}','Guitarra de prueba'),
      ('${id(911)}','${org}','${x.teams.sound}','Consola de prueba');
     insert into public.team_memberships(org_id,team_id,person_id)
      values('${org}','${x.teams.sound}','${P.musicCollab}')`,
  );
}, 120_000);
afterAll(async () => await x?.w.db.close());

const date = (offset: number) => `current_date+${offset}`;
async function meeting(offset: number) {
  const m = id(2000 + ++seq);
  const rev = id(2100 + seq);
  await db().exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time)
       values('${m}','${org}','Reunión ${seq}',${date(offset)},'10:00');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
       values('${rev}','${org}','${m}',1,'${id(U.admin)}',now()+interval '${offset} days','Reunión ${seq}',${date(offset)},'10:00',now());
     update public.meetings set published_revision_id='${rev}',status='published' where id='${m}'`,
  );
  return m;
}
async function assign(
  m: string,
  team = x.teams.music,
  person: string = P.musicCollab,
  by?: number,
) {
  const position = id(3000 + ++seq);
  const assignment = id(4000 + seq);
  const role = team === x.teams.sound ? id(911) : id(910);
  // `by` is who the database sees writing: rehearsals only count for who can
  // open them.
  await db().exec(
    `select set_config('request.jwt.claim.sub','${by ? id(by) : ""}',false);
     insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
       values('${position}','${org}','${m}','${team}','${role}','required',${seq});
     insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id)
       values('${assignment}','${org}','${m}','${position}','${person}','${team}','${role}');
     select set_config('request.jwt.claim.sub','',false)`,
  );
  return assignment;
}
const status = async (assignment: string) =>
  (
    await db().query<{ status: string }>(
      `select status from public.assignments where id='${assignment}'`,
    )
  ).rows[0].status;
async function sayCan(
  offset: number,
  team = x.teams.music,
  person: string = P.musicCollab,
  user: number = U.musicCollab,
) {
  await x.w.as(
    U.admin,
    `select public.request_availability('${team}',array[${date(offset)}]::date[],array['${person}']::uuid[])`,
  );
  await x.w.as(
    user,
    `select public.respond_availability('${team}',${date(offset)},'can')`,
  );
}
const decline = (assignment: string) =>
  x.w.as(
    U.musicCollab,
    `select public.confirm_assignment('${assignment}','unavailable','No llego')`,
  );

describe("confirm_if_available after a «No puedo»", () => {
  it("leaves the new post pending, until the person says «Puedo» again", async () => {
    await sayCan(20);
    const m = await meeting(20);
    const first = await assign(m);
    expect(await status(first)).toBe("confirmed");
    await decline(first);
    const second = await assign(m);
    expect(await status(second)).toBe("pending");
    await decline(second);
    await sayCan(20);
    expect(await status(await assign(m))).toBe("confirmed");
  });

  it("confirms again after the day is offered again", async () => {
    await sayCan(21);
    const m = await meeting(21);
    const first = await assign(m);
    await decline(first);
    await x.w.as(
      U.musicCollab,
      `select public.set_day_answers('${P.musicCollab}',array[${date(21)}]::date[],null,null)`,
    );
    expect(await status(await assign(m))).toBe("confirmed");
  });

  it("is not moved by a decline in another team or another meeting", async () => {
    await sayCan(22);
    await sayCan(22, x.teams.sound);
    const m = await meeting(22);
    await decline(await assign(m));
    expect(await status(await assign(m, x.teams.sound))).toBe("confirmed");
    expect(await status(await assign(await meeting(22)))).toBe("confirmed");
  });

  it("does not take leaving the team for a «No puedo»", async () => {
    await sayCan(23);
    const m = await meeting(23);
    const first = await assign(m);
    await x.w.as(
      U.admin,
      `select public.remove_team_member('${org}','${x.teams.music}','${P.musicCollab}')`,
    );
    expect(await status(first)).toBe("unavailable");
    await db().exec(
      `insert into public.team_memberships(org_id,team_id,person_id)
       values('${org}','${x.teams.music}','${P.musicCollab}')`,
    );
    expect(await status(await assign(m))).toBe("confirmed");
  });
});

const move = (m: string, offset: number) =>
  db().exec(`update public.meetings set date=${date(offset)} where id='${m}'`);

describe("moving the meeting after a «No puedo»", () => {
  it("does not confirm the new post on the way back, and still confirms others", async () => {
    await sayCan(30);
    const m = await meeting(30);
    const first = await assign(m);
    await decline(first);
    const second = await assign(m);
    await move(m, 31);
    await move(m, 30);
    expect(await status(second)).toBe("pending");
    // Control: the same move confirms whoever did not say no.
    await sayCan(40);
    const other = await meeting(39);
    const post = await assign(other);
    expect(await status(post)).toBe("pending");
    await move(other, 40);
    expect(await status(post)).toBe("confirmed");
  });

  it("lets the person be asked again instead of showing «Dijo que puede»", async () => {
    await sayCan(50);
    const m = id(2000 + ++seq);
    await db().exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time)
         values('${m}','${org}','Borrador',${date(50)},'10:00')`,
    );
    const first = await assign(m);
    await db().exec(
      `update public.assignments set status='unavailable', responded_at=clock_timestamp() where id='${first}'`,
    );
    const second = await assign(m);
    const states = await x.w.as<{ state: string }>(
      U.musicResp,
      `select state from public.meeting_ask_states('${m}') where assignment_id='${second}'`,
    );
    expect(states.rows).toEqual([{ state: "askable" }]);
    const asked = await x.w.as<{ n: number }>(
      U.musicResp,
      `select public.ask_meeting_people('${m}') n`,
    );
    expect(asked.rows[0].n).toBe(1);
  });
});

describe("«unavailable» that is not the person's «No»", () => {
  it("does not count a replacement asked for by somebody else", async () => {
    await sayCan(60);
    await sayCan(61);
    const ask = async (offset: number, who: number) => {
      const m = await meeting(offset);
      const post = await assign(m);
      await db().exec(
        `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version)
           select id,org_id,published_revision_id,'running',now(),1 from public.meetings where id='${m}'`,
      );
      await x.w.as(
        who,
        `select public.request_live_replacement('${post}','Prueba')`,
      );
      expect(await status(post)).toBe("unavailable");
      return status(await assign(m));
    };
    expect(await ask(60, U.musicResp)).toBe("confirmed");
    expect(await ask(61, U.musicCollab)).toBe("pending");
  });

  it("does not count a team taken off a rehearsal, where auto-confirm works", async () => {
    const day = 8;
    await sayCan(day, x.teams.sound, P.soundCollab, U.soundCollab);
    const rehearsal = (
      await x.w.as<{ id: string }>(
        U.musicResp,
        `select (public.create_team_rehearsal('${x.teams.music}',
           jsonb_build_object('title','Ensayo','date',(${date(day)})::text,
             'startLocalTime','20:00','timezone','America/Argentina/Buenos_Aires'))->>'id') id`,
      )
    ).rows[0].id;
    const join = async () => {
      const invitation = (
        await x.w.as<{ id: string }>(
          U.musicResp,
          `select public.invite_team_to_rehearsal('${rehearsal}','${x.teams.sound}') id`,
        )
      ).rows[0].id;
      await x.w.as(
        U.soundResp,
        `select public.respond_rehearsal_invitation('${invitation}',true)`,
      );
      return invitation;
    };
    const place = () =>
      assign(rehearsal, x.teams.sound, P.soundCollab, U.soundResp);
    const invitation = await join();
    const first = await place();
    expect(await status(first)).toBe("confirmed");
    await x.w.as(
      U.musicResp,
      `select public.withdraw_rehearsal_team('${invitation}')`,
    );
    expect(await status(first)).toBe("unavailable");
    await join();
    const second = await place();
    expect(await status(second)).toBe("confirmed");
    // Their own «No» after that still counts. A rehearsal that was never
    // published takes no answer through the public call, so it is written as is.
    await db().exec(
      `update public.assignments set status='unavailable', responded_at=clock_timestamp() where id='${second}'`,
    );
    expect(await status(await place())).toBe("pending");
  });
});
