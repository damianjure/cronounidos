import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Whoever cannot open the private meeting of a team neither keeps nor gets a
// notice about its requests: it carries the title, the date and the text.
// Fictitious data.
let w: World;
let rehearsal: string, invitation: string;
const shared = id(720);

const call = async (user: number, fn: string) =>
  (await w.as<{ id: string }>(user, `select (public.${fn}) id`)).rows[0].id;
const ask = (user: number, team: string, meeting = rehearsal) =>
  call(user, `create_request('${meeting}','${team}',null,'¿Llegan antes?')`);
const answer = (user: number, request: string) =>
  call(user, `answer_request('${request}','Sí, a las 19')`);
const withdraw = () =>
  call(U.musicResp, `withdraw_rehearsal_team('${invitation}')`);
// The day changed and the invited team says it is not coming.
const decline = async () => {
  await w.db.exec(
    `update public.meetings set date=date+2 where id='${rehearsal}'`,
  );
  await call(
    U.soundResp,
    `respond_rehearsal_invitation('${invitation}',false)`,
  );
};
const told = async (kind: string, request: string) =>
  (
    await w.db.query<{ user_id: string }>(
      `select user_id from public.assignment_notifications
        where kind='${kind}' and payload_json->>'requestId'='${request}' order by user_id`,
    )
  ).rows.map((r) => Object.values(U).find((n) => id(n) === r.user_id));
const reads = async (user: number, request: string) =>
  (
    await w.as<{ r: { id: string; answer: string | null }[] }>(
      user,
      `select public.list_requests() r`,
    )
  ).rows[0].r.find((r) => r.id === request);
const member = (user: number, status: string) =>
  w.db.exec(
    `update public.memberships set status='${status}' where org_id='${org}' and user_id='${id(user)}'`,
  );

beforeEach(async () => {
  w = await World.create();
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.soundResp, null, [
    { team: w.teams.sound, level: "responsible" },
  ]);
  // Responsable of the invited team and also part of the owner team.
  await w.save(U.other, null, [
    { team: w.teams.sound, level: "responsible" },
    { team: w.teams.music, level: "collaborator" },
  ]);
  await w.db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time) values('${shared}','${org}','Domingo',current_date+5,'10:00')`,
  );
  rehearsal = await call(
    U.musicResp,
    `create_team_rehearsal('${w.teams.music}',jsonb_build_object('title','Ensayo privado','date',(current_date+4)::text,'startLocalTime','20:00','timezone','America/Argentina/Buenos_Aires'))->>'id'`,
  );
  invitation = await call(
    U.musicResp,
    `invite_team_to_rehearsal('${rehearsal}','${w.teams.sound}')`,
  );
  await call(U.soundResp, `respond_rehearsal_invitation('${invitation}',true)`);
  return () => w.db.close();
}, 60_000);

describe("an invited team that leaves the rehearsal", () => {
  for (const [name, leave] of [
    ["withdrawn", withdraw],
    ["not coming on the new day", decline],
  ] as const)
    it(`${name}: loses the notices of its requests, and nobody else does`, async () => {
      const request = await ask(U.musicResp, w.teams.sound);
      const church = await ask(U.musicResp, w.teams.sound, shared);
      const back = await ask(U.soundResp, w.teams.music);
      expect(await told("request_received", request)).toEqual([
        U.soundResp,
        U.other,
      ]);

      await leave();

      expect(await reads(U.soundResp, request)).toBeUndefined();
      expect(await told("request_received", request)).toEqual([U.other]);
      expect(await told("request_received", church)).toEqual([
        U.soundResp,
        U.other,
      ]);
      expect(await told("request_received", back)).toEqual([
        U.musicResp,
        U.other,
      ]);
    });

  it("a suspended Responsable loses them when the account comes back", async () => {
    const request = await ask(U.musicResp, w.teams.sound);
    await member(U.soundResp, "suspended");
    await withdraw();
    expect(await told("request_received", request)).toContain(U.soundResp);
    await member(U.soundResp, "approved");
    expect(await told("request_received", request)).toEqual([U.other]);
  });
});

describe("the notice of an answer", () => {
  for (const [name, leave] of [
    ["withdrawn", withdraw],
    ["not coming on the new day", decline],
  ] as const)
    it(`received before the team was ${name}: is lost with the access, and only that one`, async () => {
      const gone = await ask(U.soundResp, w.teams.music);
      const kept = await ask(U.other, w.teams.music);
      const church = await ask(U.soundResp, w.teams.music, shared);
      for (const request of [gone, kept, church])
        await answer(U.musicResp, request);
      expect(await told("request_answered", gone)).toEqual([U.soundResp]);

      await leave();

      expect(await told("request_answered", gone)).toEqual([]);
      expect(await told("request_answered", kept)).toEqual([U.other]);
      expect(await told("request_answered", church)).toEqual([U.soundResp]);
      expect((await reads(U.musicResp, gone))?.answer).toBe("Sí, a las 19");
    });

  it("a suspended sender loses it when the account comes back", async () => {
    const request = await ask(U.soundResp, w.teams.music);
    await answer(U.musicResp, request);
    await member(U.soundResp, "suspended");
    await withdraw();
    expect(await told("request_answered", request)).toEqual([U.soundResp]);
    await member(U.soundResp, "approved");
    expect(await told("request_answered", request)).toEqual([]);
  });

  it("one of the oldest, which does not say its request, is lost too", async () => {
    await answer(U.musicResp, await ask(U.soundResp, w.teams.music));
    await w.db.exec(
      `update public.assignment_notifications set payload_json=payload_json-'requestId' where kind='request_answered'`,
    );
    const left = async () =>
      (
        await w.db.query(
          `select 1 from public.assignment_notifications where kind='request_answered'`,
        )
      ).rows.length;
    expect(await left()).toBe(1);
    await withdraw();
    expect(await left()).toBe(0);
  });

  it("the migration deletes the ones already stored, and nothing else", async () => {
    const stale = await ask(U.soundResp, w.teams.music);
    const oldest = await ask(U.soundResp, w.teams.music);
    const kept = await ask(U.other, w.teams.music);
    const church = await ask(U.soundResp, w.teams.music, shared);
    const received = await ask(U.musicResp, w.teams.sound);
    for (const request of [stale, oldest, kept, church])
      await answer(U.musicResp, request);
    // As they were left before this change: back after the team has gone.
    await w.db.exec(
      `create table public.saved as select * from public.assignment_notifications where user_id='${id(U.soundResp)}'`,
    );
    await withdraw();
    await w.db.exec(
      `insert into public.assignment_notifications select s.* from public.saved s
        where not exists(select 1 from public.assignment_notifications n where n.id=s.id);
       drop table public.saved;
       -- The oldest notices do not say which request they are of.
       update public.assignment_notifications set payload_json=payload_json-'requestId'
        where kind='request_answered' and payload_json->>'requestId'='${oldest}'`,
    );
    expect(await told("request_answered", stale)).toEqual([U.soundResp]);
    const count = async () =>
      (
        await w.db.query<{ n: number }>(
          "select count(*)::int n from public.assignment_notifications",
        )
      ).rows[0].n;
    const before = await count();

    const dir = "supabase/migrations/";
    const file = readdirSync(dir).find((f) =>
      f.endsWith("_avisos_de_respuesta_sin_acceso.sql"),
    );
    await w.db.exec(readFileSync(dir + file, "utf8"));

    expect(await told("request_answered", stale)).toEqual([]);
    expect(await told("request_answered", kept)).toEqual([U.other]);
    expect(await told("request_answered", church)).toEqual([U.soundResp]);
    expect(await told("request_received", received)).toContain(U.soundResp);
    expect(await count()).toBe(before - 2);
  });

  it("does not reach a sender who can no longer open the meeting; the answer is stored", async () => {
    const request = await ask(U.soundResp, w.teams.music);
    await withdraw();
    await answer(U.musicResp, request);
    expect(await told("request_answered", request)).toEqual([]);
    expect(await reads(U.soundResp, request)).toBeUndefined();
    expect((await reads(U.musicResp, request))?.answer).toBe("Sí, a las 19");
  });

  it("reaches a sender who still may, there and in a meeting of the church", async () => {
    const invited = await ask(U.soundResp, w.teams.music);
    await answer(U.musicResp, invited);
    expect(await told("request_answered", invited)).toEqual([U.soundResp]);
    await withdraw();
    const church = await ask(U.soundResp, w.teams.music, shared);
    await answer(U.musicResp, church);
    expect(await told("request_answered", church)).toEqual([U.soundResp]);
  });

  it("of a parallel program reaches a sender who no longer opens it, who still reads the request", async () => {
    const program = id(721),
      request = id(722);
    await w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time,parent_meeting_id) values('${program}','${org}','Niños',current_date+5,'10:00','${shared}');
       insert into public.meeting_requests(id,org_id,meeting_id,sender_user,sender_kind,sender_team,to_team,body) values('${request}','${org}','${program}','${id(U.soundResp)}','area','${w.teams.sound}','${w.teams.music}','¿Llegan antes?')`,
    );
    const opens = await w.as<{ ok: boolean }>(
      U.soundResp,
      `select private.rehearsal_ok('${program}') ok`,
    );
    expect(opens.rows[0].ok).toBe(false);
    await answer(U.musicResp, request);
    expect(await told("request_answered", request)).toEqual([U.soundResp]);
    expect((await reads(U.soundResp, request))?.answer).toBe("Sí, a las 19");
    await w.db.exec(`select private.prune_request_notices('${org}',null)`);
    expect(await told("request_answered", request)).toEqual([U.soundResp]);
  });
});
