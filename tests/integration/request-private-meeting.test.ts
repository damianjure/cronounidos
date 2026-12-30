import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// A request about the private meeting of a team reaches only who can open that
// meeting: the notice carries its title, its date and the text. Fictitious data.
let w: World;
let rehearsal: string;
const shared = id(720);
const refused = { code: "CU540", message: "Team has nobody to answer" };
type To = { team?: string; pastor?: number };

const ask = async (user: number, to: To, meeting = rehearsal) =>
  (
    await w.as<{ id: string }>(
      user,
      `select public.create_request('${meeting}',${to.team ? `'${to.team}'` : "null"},${to.pastor ? `'${id(to.pastor)}'` : "null"},'¿Nos prestan dos micrófonos?') id`,
    )
  ).rows[0].id;
const stored = async () =>
  (
    await w.db.query<{ requests: number; notices: number }>(
      `select (select count(*)::int from public.meeting_requests) requests,
              (select count(*)::int from public.assignment_notifications where kind='request_received') notices`,
    )
  ).rows[0];
const notified = async (request: string) =>
  (
    await w.db.query<{ user_id: string }>(
      `select user_id from public.assignment_notifications
        where kind='request_received' and payload_json->>'requestId'='${request}' order by user_id`,
    )
  ).rows.map((r) => Object.values(U).find((n) => id(n) === r.user_id));
const canAnswer = async (user: number, request: string) =>
  (
    await w.as<{ r: { id: string; canAnswer: boolean }[] }>(
      user,
      `select public.list_requests() r`,
    )
  ).rows[0].r.find((r) => r.id === request)?.canAnswer;
const gaps = async (user: number | null, meetings = [rehearsal, shared]) =>
  (
    await w.as<{
      r: { meetingId: string; teamId: string | null; userId: string | null }[];
    }>(
      user,
      `select public.request_reach('${org}',array[${meetings.map((m) => `'${m}'`)}]::uuid[]) r`,
    )
  ).rows[0].r;
const marked = async (user: number = U.musicResp) => {
  const all = await gaps(user);
  expect(all.every((g) => g.meetingId === rehearsal)).toBe(true);
  return {
    sound: all.some((g) => g.teamId === w.teams.sound),
    music: all.some((g) => g.teamId === w.teams.music),
    pastor: all.some((g) => g.userId === id(U.pastor)),
  };
};
const refuses = async (user: number, to: To) => {
  const before = await stored();
  await expect(ask(user, to)).rejects.toMatchObject(refused);
  expect(await stored()).toEqual(before);
};

beforeAll(async () => {
  w = await World.create();
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.musicCollab, null, [
    { team: w.teams.music, level: "collaborator" },
  ]);
  await w.save(U.soundResp, null, [
    { team: w.teams.sound, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: w.teams.sound, level: "collaborator" },
  ]);
  await w.save(U.pastor, "consulta", []);
  await w.db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time) values('${shared}','${org}','Domingo',current_date+5,'10:00')`,
  );
  rehearsal = (
    await w.as<{ id: string }>(
      U.musicResp,
      `select (public.create_team_rehearsal('${w.teams.music}',jsonb_build_object('title','Ensayo privado','date',(current_date+4)::text,'startLocalTime','20:00','timezone','America/Argentina/Buenos_Aires'))->>'id') id`,
    )
  ).rows[0].id;
}, 120_000);
afterAll(() => w?.db.close());

describe("a team that cannot open the private meeting", () => {
  it("not invited: refused for every sender, nothing stored nor notified", async () => {
    for (const user of [U.musicResp, U.admin])
      await refuses(user, { team: w.teams.sound });
  });

  it("the form is told the same, only about the private meeting", async () => {
    for (const user of [U.musicResp, U.admin])
      expect(await marked(user)).toEqual({
        sound: true,
        music: false,
        pastor: true,
      });
  });

  it("nobody learns of a meeting they cannot open, nor asks without sending", async () => {
    expect(await gaps(U.soundResp)).toEqual([]);
    for (const user of [U.musicCollab, U.plain, U.foreignAdmin, null])
      await expect(gaps(user)).rejects.toMatchObject({ code: "42501" });
    await expect(
      w.as(
        U.admin,
        `select * from private.request_team_accounts('${org}',null)`,
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("a Pastor who is not part of it: refused too", async () => {
    await refuses(U.musicResp, { pastor: U.pastor });
  });

  it("whoever cannot open it is told nothing about it", async () => {
    await expect(
      ask(U.soundResp, { team: w.teams.music }),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("only the account that also belongs to the owner team is notified", async () => {
    await w.save(U.soundCollab, null, [
      { team: w.teams.sound, level: "collaborator" },
      { team: w.teams.music, level: "collaborator" },
    ]);
    const request = await ask(U.musicResp, { team: w.teams.sound });
    expect(await notified(request)).toEqual([U.soundCollab]);
    expect(await canAnswer(U.soundCollab, request)).toBe(true);
    await w.save(U.soundCollab, null, [
      { team: w.teams.sound, level: "collaborator" },
    ]);
  });
});

describe("a sender who is also in the other team", () => {
  const also = (level: string | null) =>
    w.save(U.musicResp, null, [
      { team: w.teams.music, level: "responsible" },
      ...(level ? [{ team: w.teams.sound, level }] : []),
    ]);

  it("does not count: nobody else there would get it", async () => {
    await also("collaborator");
    await refuses(U.musicResp, { team: w.teams.sound });
    expect((await marked()).sound).toBe(true);
    await also(null);
  });

  it("a team of one keeps its own request, as before", async () => {
    await w.save(U.musicCollab, null, []);
    const request = await ask(U.musicResp, { team: w.teams.music });
    expect(await notified(request)).toEqual([]);
    expect(await canAnswer(U.musicResp, request)).toBe(true);
    expect((await marked()).music).toBe(false);
    await w.save(U.musicCollab, null, [
      { team: w.teams.music, level: "collaborator" },
    ]);
  });
});

it("a Pastor who belongs to the owner team gets it", async () => {
  await w.save(U.pastor, "consulta", [
    { team: w.teams.music, level: "collaborator" },
  ]);
  const request = await ask(U.musicResp, { pastor: U.pastor });
  expect(await notified(request)).toEqual([U.pastor]);
  expect((await marked()).pastor).toBe(false);
  await w.save(U.pastor, "consulta", []);
});

it("the marks take an empty list and refuse a huge one", async () => {
  expect(await gaps(U.musicResp, [])).toEqual([]);
  await expect(
    gaps(
      U.musicResp,
      Array.from({ length: 101 }, (_, i) => id(5000 + i)),
    ),
  ).rejects.toMatchObject({ code: "42501" });
});

describe("the invitation opens and closes it", () => {
  let invitation: string;

  it("pending: still refused; accepted: its Responsable gets it and answers", async () => {
    invitation = (
      await w.as<{ id: string }>(
        U.musicResp,
        `select public.invite_team_to_rehearsal('${rehearsal}','${w.teams.sound}') id`,
      )
    ).rows[0].id;
    await refuses(U.musicResp, { team: w.teams.sound });
    expect((await marked()).sound).toBe(true);
    await w.as(
      U.soundResp,
      `select public.respond_rehearsal_invitation('${invitation}',true)`,
    );
    expect((await marked()).sound).toBe(false);
    const request = await ask(U.musicResp, { team: w.teams.sound });
    // The Integrante cannot open the meeting by the invitation alone.
    expect(await notified(request)).toEqual([U.soundResp]);
    expect(await canAnswer(U.soundResp, request)).toBe(true);
    await w.as(
      U.soundResp,
      `select public.answer_request('${request}','Sí, dos')`,
    );
  });

  it("the guest asks the owner team back", async () => {
    const request = await ask(U.soundResp, { team: w.teams.music });
    expect(await notified(request)).toEqual([U.musicResp, U.musicCollab]);
  });

  it("withdrawn: refused again", async () => {
    await w.as(
      U.musicResp,
      `select public.withdraw_rehearsal_team('${invitation}')`,
    );
    await refuses(U.musicResp, { team: w.teams.sound });
  });
});

it("a meeting of the whole church keeps reaching the whole team and the Pastor", async () => {
  const team = await ask(U.musicResp, { team: w.teams.sound }, shared);
  expect(await notified(team)).toEqual([U.soundResp, U.soundCollab]);
  const pastor = await ask(U.musicResp, { pastor: U.pastor }, shared);
  expect(await notified(pastor)).toEqual([U.pastor]);
});

it("with the identity in request.jwt.claims, as in Supabase, the sender stays the caller", async () => {
  await w.db.exec(
    `create or replace function auth.uid() returns uuid language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
     select set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claims','{"sub":"${id(U.musicResp)}"}',false);
     set role authenticated;`,
  );
  const call = (team: string) =>
    w.db.query<{ id: string }>(
      `select public.create_request('${rehearsal}','${team}',null,'¿Llegan antes?') id`,
    );
  try {
    await expect(call(w.teams.sound)).rejects.toMatchObject(refused);
    const request = (await call(w.teams.music)).rows[0].id;
    const reach = await w.db.query<{ r: { teamId: string }[]; me: string }>(
      `select public.request_reach('${org}',array['${rehearsal}']::uuid[]) r, auth.uid() me`,
    );
    expect(reach.rows[0].me).toBe(id(U.musicResp));
    expect(reach.rows[0].r.map((g) => g.teamId)).toContain(w.teams.sound);
    await w.db.exec("reset role");
    expect(await notified(request)).toEqual([U.musicCollab]);
    const sender = await w.db.query(
      `select sender_user from public.meeting_requests where id='${request}'`,
    );
    expect(sender.rows).toEqual([{ sender_user: id(U.musicResp) }]);
  } finally {
    await w.db.exec(
      "reset role;select set_config('request.jwt.claims','',false)",
    );
  }
});
