import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// «Retirar la propuesta» only cancels a pending proposal: from a screen that
// is out of date it must never demote someone who already accepted.
let w: World;
let team: string;
const TARGET = U.musicCollab;

const call = (by: number | null, sql: string) => w.as<{ r: string }>(by, sql);
const withdraw = async (by: number | null) =>
  (
    await call(
      by,
      `select public.withdraw_team_responsible_proposal('${team}','${id(TARGET)}') as r`,
    )
  ).rows[0].r;
const propose = () =>
  call(
    U.admin,
    `select public.set_team_responsible('${team}','${id(TARGET)}',true)`,
  );
const status = async () =>
  (
    await w.db.query<{ id: string; status: string }>(
      `select id, status from public.team_responsible_proposals where team_id='${team}' order by created_at desc limit 1`,
    )
  ).rows[0];
const respond = async (accept: boolean) =>
  call(
    TARGET,
    `select public.respond_team_responsible('${(await status()).id}',${accept})`,
  );
const level = async () =>
  (
    await w.db.query<{ level: string }>(
      `select level from public.area_roles where org_id='${org}' and team_id='${team}' and user_id='${id(TARGET)}'`,
    )
  ).rows[0]?.level;

beforeAll(async () => {
  w = await World.create();
  team = w.teams.music;
});
beforeEach(async () => {
  await w.db.exec("delete from public.team_responsible_proposals");
  await w.save(TARGET, null, [{ team, level: "collaborator" }]);
});
afterAll(async () => await w.db.close());

describe("withdraw_team_responsible_proposal", () => {
  it("cancels a pending proposal and leaves the role as it was", async () => {
    await propose();
    expect(await withdraw(U.admin)).toBe("withdrawn");
    expect((await status()).status).toBe("cancelled");
    expect(await level()).toBe("collaborator");
  });

  it("changes nothing once the person accepted", async () => {
    await propose();
    await respond(true);
    expect(await withdraw(U.admin)).toBe("accepted");
    expect(await level()).toBe("responsible");
    expect((await status()).status).toBe("accepted");
    expect(await w.can(TARGET, "assign", team)).toBe(true);
  });

  it("says it is no longer pending when the person declined", async () => {
    await propose();
    await respond(false);
    expect(await withdraw(U.admin)).toBe("gone");
    expect(await level()).toBe("collaborator");
  });

  it("is refused to whoever may not name a Responsible", async () => {
    await propose();
    for (const by of [TARGET, U.soundResp, U.foreignAdmin])
      await expect(withdraw(by)).rejects.toThrow(/Forbidden/);
    await expect(withdraw(null)).rejects.toThrow(/permission denied/);
    expect((await status()).status).toBe("pending");
  });

  it("lets Coordinación withdraw only on a team it runs", async () => {
    await w.save(U.programResp, null, [
      { team: w.teams.program, level: "responsible" },
    ]);
    const own = (
      await call(
        U.programResp,
        `select public.create_team('${org}','Jóvenes') as r`,
      )
    ).rows[0].r;
    const on = (by: number, t: string) =>
      call(
        by,
        `select public.withdraw_team_responsible_proposal('${t}','${id(TARGET)}') as r`,
      );
    await call(
      U.programResp,
      `select public.set_team_responsible('${own}','${id(TARGET)}',true)`,
    );
    expect((await on(U.programResp, own)).rows[0].r).toBe("withdrawn");
    for (const t of [team, w.teams.program])
      await expect(on(U.programResp, t)).rejects.toThrow(/Forbidden/);
    await expect(on(U.admin, w.teams.program)).rejects.toThrow(/Forbidden/);

    // Accepted from another screen meanwhile: told so, and nothing changes.
    await call(
      U.programResp,
      `select public.set_team_responsible('${own}','${id(TARGET)}',true)`,
    );
    const pending = (
      await w.db.query<{ id: string }>(
        `select id from public.team_responsible_proposals where team_id='${own}' and status='pending'`,
      )
    ).rows[0].id;
    await call(
      TARGET,
      `select public.respond_team_responsible('${pending}',true)`,
    );
    expect((await on(U.programResp, own)).rows[0].r).toBe("accepted");
  });

  it("leaves «Quitar como Responsable» working as before", async () => {
    await propose();
    await respond(true);
    await call(
      U.admin,
      `select public.set_team_responsible('${team}','${id(TARGET)}',false)`,
    );
    expect(await level()).toBe("collaborator");
  });
});
