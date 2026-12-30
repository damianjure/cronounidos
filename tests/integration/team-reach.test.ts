import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// A request or a rehearsal invitation is refused when nobody of the team could
// receive it, and the forms learn it without learning who or how many.
let w: World;
const meeting = id(700);
const ushers = id(701);
let rehearsal: string;

const reach = async (user: number | null, church = org) =>
  (
    await w.as<{
      team_id: string;
      has_account: boolean;
      answers_requests: boolean;
      answers_invitations: boolean;
    }>(user, `select * from public.team_reach('${church}')`)
  ).rows;
const ofUshers = async () => {
  const row = (await reach(U.admin)).find((r) => r.team_id === ushers)!;
  return [row.has_account, row.answers_requests, row.answers_invitations];
};
const ask = (user: number, team = ushers) =>
  w.as<{ id: string }>(
    user,
    `select public.create_request('${meeting}','${team}',null,'Dos personas para la puerta') id`,
  );
const invite = (user: number = U.musicResp, team = ushers) =>
  w.as(
    user,
    `select public.invite_team_to_rehearsal('${rehearsal}','${team}') id`,
  );
const count = async (table: string, where: string) =>
  Number(
    (
      await w.db.query<{ n: number }>(
        `select count(*) n from public.${table} where ${where}`,
      )
    ).rows[0].n,
  );
const requests = () => count("meeting_requests", `to_team='${ushers}'`);
const invitations = () => count("rehearsal_invitations", `team_id='${ushers}'`);
const refused = { code: "CU540", message: "Team has nobody to answer" };

beforeAll(async () => {
  w = await World.create();
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.musicCollab, null, [
    { team: w.teams.music, level: "collaborator" },
  ]);
  await w.save(U.pastor, "consulta", []);
  await w.db
    .exec(`insert into public.teams(id,org_id,name) values('${ushers}','${org}','Ujieres');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo',current_date+5,'10:00');
insert into public.people(id,org_id,first_name,last_name) values('${id(710)}','${org}','Persona','Sin cuenta'),('${id(711)}','${org}','Persona','Con cuenta');
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${ushers}','${id(710)}');`);
  rehearsal = (
    await w.as<{ id: string }>(
      U.musicResp,
      `select (public.create_team_rehearsal('${w.teams.music}',jsonb_build_object('title','Ensayo','date',(current_date+4)::text,'startLocalTime','20:00','timezone','America/Argentina/Buenos_Aires'))->>'id') id`,
    )
  ).rows[0].id;
}, 120_000);
afterAll(() => w?.db.close());

describe("a team where nobody has an account", () => {
  it("is marked, even with people in its list", async () => {
    expect(await ofUshers()).toEqual([false, false, false]);
  });

  it("refuses the request of every sender and stores nothing", async () => {
    for (const user of [U.admin, U.musicResp, U.pastor])
      await expect(ask(user)).rejects.toMatchObject(refused);
    expect(await requests()).toBe(0);
  });

  it("refuses the rehearsal invitation and stores nothing", async () => {
    await expect(invite()).rejects.toMatchObject(refused);
    expect(await invitations()).toBe(0);
  });

  it("does not tell a stranger that the team is empty", async () => {
    await expect(ask(U.plain)).rejects.toMatchObject({ code: "42501" });
    await expect(invite(U.musicCollab)).rejects.toMatchObject({
      code: "42501",
    });
  });

  it("a team of another church is just an invalid one", async () => {
    await expect(ask(U.admin, w.foreignTeam)).rejects.toMatchObject({
      code: "CU220",
    });
    await expect(invite(U.musicResp, w.foreignTeam)).rejects.toMatchObject({
      code: "CU517",
    });
  });
});

describe("an account that cannot answer does not count", () => {
  it("a listed person without access to the team: has an account, answers nothing", async () => {
    await w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${ushers}','${id(711)}');
       update public.profiles set person_id='${id(711)}',org_id='${org}' where user_id='${id(U.other)}';`,
    );
    expect(await ofUshers()).toEqual([true, false, false]);
    await expect(ask(U.admin)).rejects.toMatchObject(refused);
    await w.db.exec(
      `update public.profiles set person_id=null where user_id='${id(U.other)}'`,
    );
  });

  it("a suspended account stops counting", async () => {
    await w.db.exec(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(U.viewer)}','${ushers}','responsible');
       update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.viewer)}'`,
    );
    expect(await ofUshers()).toEqual([false, false, false]);
    await expect(ask(U.admin)).rejects.toMatchObject(refused);
    await expect(invite()).rejects.toMatchObject(refused);
    // Nor can it read the marks, although it leads a team.
    await expect(reach(U.viewer)).rejects.toMatchObject({ code: "42501" });
    await w.db.exec(
      `delete from public.area_roles where team_id='${ushers}';
       update public.memberships set status='approved' where org_id='${org}' and user_id='${id(U.viewer)}'`,
    );
  });
});

describe("a team with one account works as before", () => {
  it("one Integrante gets the request; the invitation still needs a Responsable", async () => {
    await w.save(U.soundCollab, null, [
      { team: ushers, level: "collaborator" },
    ]);
    expect(await ofUshers()).toEqual([true, true, false]);
    await ask(U.musicResp);
    expect(await requests()).toBe(1);
    expect(
      await count(
        "assignment_notifications",
        `kind='request_received' and user_id='${id(U.soundCollab)}'`,
      ),
    ).toBe(1);
    await expect(invite()).rejects.toMatchObject(refused);
    await w.save(U.soundCollab, null, []);
  });

  it("one Responsable gets both", async () => {
    await w.save(U.soundResp, null, [{ team: ushers, level: "responsible" }]);
    expect(await ofUshers()).toEqual([true, true, true]);
    await ask(U.musicResp);
    expect(
      await count(
        "assignment_notifications",
        `kind='request_received' and user_id='${id(U.soundResp)}'`,
      ),
    ).toBe(1);
    await invite();
    expect(
      (
        await w.as(
          U.soundResp,
          `select team_name from public.my_rehearsal_invitations()`,
        )
      ).rows,
    ).toEqual([{ team_name: "Ujieres" }]);
    await expect(invite()).rejects.toMatchObject({ code: "CU510" });
  });

  it("a request to the pastor does not look at any team", async () => {
    await w.as(
      U.musicResp,
      `select public.create_request('${meeting}',null,'${id(U.pastor)}','¿Qué versículos?')`,
    );
  });
});

describe("who can read the marks", () => {
  it("only whoever can send, and only yes or no", async () => {
    for (const user of [U.admin, U.musicResp, U.pastor]) {
      const rows = await reach(user);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows)
        expect(Object.keys(row).sort()).toEqual([
          "answers_invitations",
          "answers_requests",
          "has_account",
          "team_id",
        ]);
    }
    for (const user of [U.musicCollab, U.plain, null])
      await expect(reach(user)).rejects.toMatchObject({ code: "42501" });
  });

  it("nothing of another church, in either direction", async () => {
    await expect(reach(U.admin, otherOrg)).rejects.toMatchObject({
      code: "42501",
    });
    await expect(reach(U.foreignAdmin)).rejects.toMatchObject({
      code: "42501",
    });
    const rows = await reach(U.admin);
    expect(rows.map((r) => r.team_id)).not.toContain(w.foreignTeam);
  });

  it("the counts themselves are out of reach", async () => {
    for (const user of [U.admin, U.musicResp, null])
      await expect(
        w.as(user, `select * from private.team_accounts('${org}')`),
      ).rejects.toMatchObject({ code: "42501" });
  });
});
