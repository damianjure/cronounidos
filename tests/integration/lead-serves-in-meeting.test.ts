import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { World, U, id, org } from "../helpers/access-world";

// Owner decision 23/12/2026: the Responsable says once per meeting whether they
// also serve. «Sí» is their own «puedo»; «No» keeps them out of the loading.
let w: World;
const person = (user: number) => id(600 + user);
const meeting = id(700);
const role = id(720);
const post = id(730);
const day = "current_date + 10";
const answer = (user: number, serves: boolean | null, team = w.teams.music) =>
  w.as(
    user,
    `select public.set_meeting_lead_service('${meeting}','${team}',${serves})`,
  );
const rows = async (user: number) =>
  (
    await w.as<{ person_id: string; serves: boolean | null; ask: boolean }>(
      user,
      `select person_id,serves,ask from public.meeting_lead_service('${meeting}') order by person_id`,
    )
  ).rows;
const assign = async (user: number) =>
  (
    await w.db.query<{ status: string }>(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id) values('${org}','${meeting}','${post}','${person(user)}','${w.teams.music}','${role}') returning status`,
    )
  ).rows[0].status;
const code = (run: Promise<unknown>) =>
  run.then(
    () => "ok",
    (e: { code?: string }) => e.code,
  );

beforeAll(async () => {
  w = await World.create();
  const { music } = w.teams;
  for (const u of [U.musicResp, U.other, U.plain, U.programResp])
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person(u)}','${org}','F${u}','Ficticia');
       update public.profiles set person_id='${person(u)}',org_id='${org}' where user_id='${id(u)}'`,
    );
  await w.save(U.musicResp, null, [{ team: music, level: "responsible" }]);
  await w.save(U.other, null, [{ team: music, level: "responsible" }]);
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  await w.db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${music}','${person(U.plain)}') on conflict do nothing;
     insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${music}','Voz ficticia');
     insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${music}','${person(U.musicResp)}','${role}');
     insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión ficticia',${day},'10:00');
     insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${post}','${org}','${meeting}','${music}','${role}','required',1)`,
  );
}, 120_000);
beforeEach(async () => {
  await w.db.exec(
    `truncate public.assignments cascade;
     delete from private.meeting_lead_service;
     delete from private.availability_requests;
     delete from public.person_unavailability;
     update public.meetings set status='draft',date=${day} where id='${meeting}'`,
  );
});
afterAll(async () => await w.db.close());

describe("¿Vos también vas a servir?", () => {
  it("asks each Responsable only about themselves, once, and can be changed", async () => {
    expect(await rows(U.musicResp)).toEqual([
      { person_id: person(U.musicResp), serves: null, ask: true },
      { person_id: person(U.other), serves: null, ask: false },
    ]);
    await answer(U.musicResp, true);
    expect((await rows(U.musicResp))[0].serves).toBe(true);
    await answer(U.musicResp, false);
    expect((await rows(U.musicResp))[0].serves).toBe(false);
    // The other Responsable sees it, and is still asked on their own.
    expect(await rows(U.other)).toEqual([
      { person_id: person(U.musicResp), serves: false, ask: false },
      { person_id: person(U.other), serves: null, ask: true },
    ]);
  });

  it("is refused to whoever is not a Responsable of that team", async () => {
    for (const user of [U.plain, U.programResp, U.admin, U.foreignAdmin])
      expect(await code(answer(user, true)), `user ${user}`).toBe("42501");
    expect(await code(rows(U.foreignAdmin))).toBe("42501");
    expect(await rows(U.plain)).toEqual([]);
    await expect(
      w.as(U.musicResp, `select * from private.meeting_lead_service`),
    ).rejects.toThrow(/permission denied/);
  });

  it("«Sí» leaves the post confirmed; without an answer it waits", async () => {
    expect(await assign(U.musicResp)).toBe("pending");
    await w.db.exec(`truncate public.assignments cascade`);
    await answer(U.musicResp, true);
    expect(await assign(U.musicResp)).toBe("confirmed");
    expect((await rows(U.musicResp))[0].ask).toBe(false);
  });

  it("«puedo» still confirms, and «No» confirms nothing", async () => {
    await answer(U.musicResp, false);
    expect(await assign(U.musicResp)).toBe("pending");
    await w.db.exec(
      `truncate public.assignments cascade;
       insert into private.availability_requests(org_id,team_id,person_id,date,response,responded_at) values('${org}','${w.teams.music}','${person(U.plain)}',${day},'can',now())`,
    );
    expect(await assign(U.plain)).toBe("confirmed");
  });

  it("«No» is refused while holding a place in the team", async () => {
    await assign(U.musicResp);
    expect(await code(answer(U.musicResp, false))).toBe("CU105");
  });

  it("the automatic loading skips who said «No»", async () => {
    await w.db.exec(
      `insert into private.availability_requests(org_id,team_id,person_id,date,response,responded_at,role_id) values('${org}','${w.teams.music}','${person(U.musicResp)}',${day},'can',now(),'${role}')`,
    );
    const load = async () =>
      (
        await w.db.query<{ n: number }>(
          `select private.load_available('${meeting}') n`,
        )
      ).rows[0].n;
    await answer(U.musicResp, false);
    expect(await load()).toBe(0);
    await answer(U.musicResp, true);
    expect(await load()).toBe(1);
  });

  it("a later «no puedo» takes the «Sí» back, and an earlier one does not", async () => {
    const said = (when: string) =>
      w.db.exec(
        `delete from private.availability_requests;
         insert into private.availability_requests(org_id,team_id,person_id,date,response,responded_at) values('${org}','${w.teams.music}','${person(U.musicResp)}',${day},'cannot',${when})`,
      );
    await answer(U.musicResp, true);
    await said("now()-interval '1 day'");
    expect((await rows(U.musicResp))[0].serves).toBe(true);
    await said("now()+interval '1 minute'");
    expect((await rows(U.musicResp))[0]).toMatchObject({
      serves: null,
      ask: true,
    });
    expect(await assign(U.musicResp)).toBe("pending");
  });

  it("a later «puedo» for the day does not undo the «No» of this meeting", async () => {
    await answer(U.musicResp, false);
    await w.db.exec(
      `insert into private.availability_requests(org_id,team_id,person_id,date,response,responded_at) values('${org}','${w.teams.music}','${person(U.musicResp)}',${day},'can',now()+interval '1 minute')`,
    );
    expect((await rows(U.musicResp))[0].serves).toBe(false);
  });

  it("stepping down from the post takes the «Sí» back", async () => {
    await answer(U.musicResp, true);
    await assign(U.musicResp);
    await w.db.exec(
      `update public.assignments set status='unavailable',responded_at=now()+interval '1 minute'`,
    );
    expect((await rows(U.musicResp))[0]).toMatchObject({
      serves: null,
      ask: true,
    });
  });

  it("an absence for that day wins over the «Sí»", async () => {
    await answer(U.musicResp, true);
    await w.db.exec(
      `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${person(U.musicResp)}',${day},${day})`,
    );
    expect(await code(assign(U.musicResp))).toBe("CU101");
  });

  it("a «Sí» for a new date confirms when that date becomes the meeting's", async () => {
    await assign(U.musicResp);
    await w.db.exec(
      `insert into private.meeting_lead_service(org_id,meeting_id,team_id,person_id,day,serves) values('${org}','${meeting}','${w.teams.music}','${person(U.musicResp)}',${day}+7,true);
       update public.meetings set date=${day}+7 where id='${meeting}'`,
    );
    const { rows: after } = await w.db.query<{ status: string }>(
      `select status from public.assignments`,
    );
    expect(after).toEqual([{ status: "confirmed" }]);
  });

  it("nobody asks again whoever said «Sí», and neither RPC is open to anon or suspended accounts", async () => {
    await assign(U.musicResp);
    const state = async () =>
      (
        await w.as<{ state: string }>(
          U.other,
          `select state from public.meeting_ask_states('${meeting}')`,
        )
      ).rows.map((r) => r.state);
    expect(await state()).toEqual(["askable"]);
    await answer(U.musicResp, true);
    expect(await state()).toEqual(["said_can"]);
    await expect(
      w.as(null, `select public.meeting_lead_service('${meeting}')`),
    ).rejects.toThrow(/permission denied/);
    await w.db.exec(
      `update public.memberships set status='suspended' where user_id='${id(U.other)}'`,
    );
    expect(await code(answer(U.other, true))).toBe("42501");
    expect(await code(rows(U.other))).toBe("42501");
    await w.db.exec(
      `update public.memberships set status='approved' where user_id='${id(U.other)}'`,
    );
  });

  it("asks again when the meeting moves, and is closed with the meeting", async () => {
    await answer(U.musicResp, true);
    await w.db.exec(
      `update public.meetings set date=${day}+7 where id='${meeting}'`,
    );
    expect((await rows(U.musicResp))[0]).toMatchObject({
      serves: null,
      ask: true,
    });
    await w.db.exec(
      `update public.meetings set status='cancelled' where id='${meeting}'`,
    );
    expect((await rows(U.musicResp))[0].ask).toBe(false);
    expect(await code(answer(U.musicResp, true))).toBe("CU002");
  });

  it("stops counting when the role is taken away", async () => {
    await answer(U.other, true);
    await w.save(U.other, null, []);
    expect(await rows(U.musicResp)).toHaveLength(1);
    expect(await code(answer(U.other, true))).toBe("42501");
  });
});
