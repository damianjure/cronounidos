import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Owner decision 29/12/2026: only Admin names or removes the Responsable of a
// team. The Coordinador could, in the teams Coordinación runs, by four ways;
// each one is closed here with the same call working for Admin.
let w: World;
let team: string;
const person = id(940);
const member = U.musicCollab;

const fail = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};
const level = async (user = member) =>
  (
    await w.db.query<{ level: string }>(
      `select level from public.area_roles where team_id='${team}' and user_id='${id(user)}'`,
    )
  ).rows[0]?.level ?? null;
const name = (by: number, on: boolean) =>
  w.as(
    by,
    `select public.set_team_responsible('${team}','${id(member)}',${on})`,
  );
const pending = async () =>
  (
    await w.db.query<{ id: string }>(
      `select id from public.team_responsible_proposals where team_id='${team}' and status='pending'`,
    )
  ).rows[0]?.id;
const accept = (proposal: string) =>
  w.as(member, `select public.respond_team_responsible('${proposal}',true)`);
const mayInvite = async (by: number, special: string | null, levels: object) =>
  (
    await w.db.query<{ ok: boolean }>(
      `select private.user_may_invite('${org}','${id(by)}',${special ? `'${special}'` : "null"},'${JSON.stringify(levels)}'::jsonb,null) as ok`,
    )
  ).rows[0].ok;

beforeAll(async () => {
  w = await World.create();
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  team = (
    await w.as<{ id: string }>(
      U.programResp,
      `select public.create_team('${org}','Jóvenes') as id`,
    )
  ).rows[0].id;
  await w.save(member, null, [{ team, level: "collaborator" }]);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Ana','Ficticia');
     update public.profiles set person_id='${person}',org_id='${org}' where user_id='${id(member)}';
     insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}') on conflict do nothing`,
  );
});
afterAll(async () => await w.db.close());

describe("only Admin names or removes the Responsable", () => {
  it("naming: refused to the Coordinador in the team they run, works for Admin", async () => {
    expect(await fail(name(U.programResp, true))).toBe("Forbidden");
    expect(await pending()).toBeUndefined();
    await name(U.admin, true);
    await accept((await pending())!);
    expect(await level()).toBe("responsible");
  });

  it("removing the role: refused to the Coordinador, works for Admin", async () => {
    expect(await fail(name(U.programResp, false))).toBe("Forbidden");
    expect(await level()).toBe("responsible");
    await name(U.admin, false);
    expect(await level()).toBe("collaborator");
  });

  it("a proposal the Coordinador left waiting names nobody", async () => {
    await name(U.admin, true);
    const p = (await pending())!;
    await w.db.exec(
      `update public.team_responsible_proposals set proposed_by='${id(U.programResp)}' where id='${p}'`,
    );
    await accept(p);
    expect(await level()).toBe("collaborator");
  });

  it("the team list protects pending proposals and current Responsables", async () => {
    // A manual «asignar» edits every list; being Coordinador as well no longer helps.
    await w.db.exec(
      `update public.permission_grants set source=null where org_id='${org}' and subject_user_id='${id(U.programResp)}' and team_id is null and permission='assign'`,
    );
    const take = (by: number) =>
      w.as(
        by,
        `select public.remove_team_member('${org}','${team}','${person}')`,
      );
    await name(U.admin, true);
    const proposal = await pending();
    expect(proposal).toBeDefined();
    await expect(take(U.programResp)).rejects.toMatchObject({ code: "CU523" });
    expect(await pending()).toBe(proposal);
    expect(await level()).toBe("collaborator");
    await name(U.admin, false);

    await w.save(member, null, [{ team, level: "responsible" }]);
    expect(await fail(take(U.programResp))).toBe("Responsible");
    expect(await level()).toBe("responsible");
    // The same call, once they are an Integrante, goes through.
    await name(U.admin, false);
    expect(await fail(take(U.programResp))).toBeNull();
    expect(await level()).toBeNull();
  });

  it("inviting: the Coordinador invites Integrantes and a Pastor, never a Responsable", async () => {
    const as = (l: string) => [{ team, level: l }];
    expect(await mayInvite(U.programResp, null, as("responsible"))).toBe(false);
    expect(await mayInvite(U.programResp, null, [{ team }])).toBe(false);
    expect(await mayInvite(U.programResp, null, as("collaborator"))).toBe(true);
    expect(await mayInvite(U.programResp, "consulta", [])).toBe(true);
    expect(await mayInvite(U.admin, null, as("responsible"))).toBe(true);
  });

  it("the Coordinador still runs the team while nobody leads it", async () => {
    const r = await w.as<{ ok: boolean }>(
      U.programResp,
      `select public.can_edit_team_list('${org}','${team}') as ok`,
    );
    expect(r.rows[0].ok).toBe(true);
  });
});

// Owner decision 30/12/2026: archiving or deleting the team left its Responsable
// with a role that did nothing, so only Admin does it while somebody leads it.
describe("only Admin archives or deletes a team with a Responsable", () => {
  const LOCKED = "Led team is locked";
  const set = (by: number, what: string) =>
    w.as(by, `update public.teams set ${what} where id='${team}'`);
  const drop = (by: number) =>
    w.as(by, `delete from public.teams where id='${team}'`);
  const active = async () =>
    (
      await w.db.query<{ active: boolean }>(
        `select active from public.teams where id='${team}'`,
      )
    ).rows[0]?.active;
  const clear = () =>
    w.db.exec(
      `delete from public.team_responsible_proposals where team_id='${team}'`,
    );

  it("with a Responsable: refused to the Coordinador, who still renames it", async () => {
    await clear();
    await w.save(member, null, [{ team, level: "responsible" }]);
    expect(await fail(set(U.programResp, "active=false"))).toBe(LOCKED);
    expect(await fail(drop(U.programResp))).toBe(LOCKED);
    expect(await active()).toBe(true);
    expect(await fail(set(U.programResp, "name='Jóvenes 2'"))).toBeNull();
    // The form always sends «active»; unchanged, it is not a deactivation.
    expect(
      await fail(set(U.programResp, "name='Jóvenes',active=true")),
    ).toBeNull();
  });

  it("Admin archives it, and the Coordinador may bring it back", async () => {
    await set(U.admin, "active=false");
    expect(await active()).toBe(false);
    expect(await fail(set(U.programResp, "active=true"))).toBeNull();
    expect(await active()).toBe(true);
  });

  it("with a proposal waiting: refused until it is answered", async () => {
    await w.save(member, null, [{ team, level: "collaborator" }]);
    await name(U.admin, true);
    expect(await pending()).toBeTruthy();
    expect(await fail(set(U.programResp, "active=false"))).toBe(LOCKED);
    expect(await fail(drop(U.programResp))).toBe(LOCKED);
    await w.as(
      member,
      `select public.respond_team_responsible('${await pending()}',false)`,
    );
    expect(await fail(set(U.programResp, "active=false"))).toBeNull();
    expect(await active()).toBe(false);
    await set(U.admin, "active=true");
  });

  it("with an Integrante only: the Coordinador archives it as before", async () => {
    expect(await level()).toBe("collaborator");
    expect(await fail(set(U.programResp, "active=false"))).toBeNull();
    expect(await active()).toBe(false);
  });

  it("an invitation as Responsable counts until it expires", async () => {
    await set(U.admin, "active=true");
    await w.db.exec(
      `insert into public.team_join_requests(id,org_id,team_id,person_id,user_id) values('${id(941)}','${org}','${team}','${person}','${id(member)}');
       insert into public.invitation_team_offers(org_id,team_id,level,join_request_id,person_id,user_id,status,expires_at,created_by)
       values('${org}','${team}','responsible','${id(941)}','${person}','${id(member)}','pending',now()+interval '1 day','${id(U.admin)}')`,
    );
    expect(await fail(set(U.programResp, "active=false"))).toBe(LOCKED);
    await w.db.exec(
      `update public.invitation_team_offers set expires_at=now()-interval '1 day' where team_id='${team}'`,
    );
    expect(await fail(set(U.programResp, "active=false"))).toBeNull();
    await w.db.exec(
      `delete from public.invitation_team_offers where team_id='${team}'; delete from public.team_join_requests where id='${id(941)}'`,
    );
  });

  it("a team that nobody leads is still deleted by the Coordinador", async () => {
    const empty = (
      await w.as<{ id: string }>(
        U.programResp,
        `select public.create_team('${org}','Vacío') as id`,
      )
    ).rows[0].id;
    expect(
      await fail(
        w.as(U.programResp, `delete from public.teams where id='${empty}'`),
      ),
    ).toBeNull();
    const left = await w.db.query(
      `select 1 from public.teams where id='${empty}'`,
    );
    expect(left.rows).toHaveLength(0);
  });

  it("nobody runs the guard by hand", async () => {
    const r = await w.db.query<{ ok: boolean }>(
      `select has_function_privilege('authenticated','private.guard_led_team()','execute')
           or has_function_privilege('anon','private.guard_led_team()','execute') as ok`,
    );
    expect(r.rows[0].ok).toBe(false);
  });
});
