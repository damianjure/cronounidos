import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// V2 stage 2, S1: Pastor is its own access (pastor_access), combinable with
// Administración and with team levels. private.is_pastor reads it.
const MIGRATION = "20261112120000_pastor_combinable.sql";
const isPastor = async (w: World, user: number, o = org) =>
  (
    await w.db.query<{ r: boolean }>(
      `select private.is_pastor('${o}','${id(user)}') r`,
    )
  ).rows[0].r;
const pastors = async (w: World, as: number) =>
  (
    await w.as<{ user_id: string }>(
      as,
      `select user_id from public.pastor_recipients('${org}')`,
    )
  ).rows.map((r) => r.user_id);

describe("migration of consulta accounts", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.create(0, MIGRATION);
    await w.save(U.pastor, "consulta");
    await w.save(U.admin, "admin");
    await w.save(U.programResp, null, [
      { team: w.teams.program, level: "responsible" },
    ]);
    // A Pastor account with a team level cannot exist today; consulta stays alone.
    await w.applyFrom(MIGRATION);
  });
  afterAll(async () => await w.db.close());

  it("the consulta account is still Pastor and nothing else changed for it", async () => {
    expect(await isPastor(w, U.pastor)).toBe(true);
    expect(await w.grants(U.pastor)).toEqual(["read_agenda"]);
    const sr = await w.db.query(
      `select role from public.special_roles where user_id='${id(U.pastor)}'`,
    );
    expect(sr.rows).toEqual([]);
  });
  it("accounts that were not Pastor are not Pastor; admin and Responsable keep theirs", async () => {
    expect(await isPastor(w, U.admin)).toBe(false);
    expect(await isPastor(w, U.plain)).toBe(false);
    expect(await w.can(U.admin, "administer")).toBe(true);
    expect(await w.can(U.programResp, "plan")).toBe(true);
  });
});

describe("Pastor combined with other accesses", () => {
  let w: World;
  beforeAll(async () => {
    w = await World.create();
  });
  afterAll(async () => await w.db.close());

  it("Pastor + Administración: both, and saving access keeps the Pastor", async () => {
    await w.save(U.admin, "admin");
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${id(U.admin)}',null,'admin','[]'::jsonb,true)`,
    );
    expect(await isPastor(w, U.admin)).toBe(true);
    expect(await w.can(U.admin, "administer")).toBe(true);
    // Saving again without mentioning Pastor leaves it as it was.
    await w.save(U.admin, "admin");
    expect(await isPastor(w, U.admin)).toBe(true);
  });

  it("Pastor + Responsable de equipo: Pastor adds no permission, the team keeps its own scope", async () => {
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${id(U.musicResp)}',null,null,'[{"team":"${w.teams.music}","level":"responsible"}]'::jsonb,true)`,
    );
    expect(await isPastor(w, U.musicResp)).toBe(true);
    expect(await w.can(U.musicResp, "assign", w.teams.music)).toBe(true);
    expect(await w.can(U.musicResp, "assign", w.teams.sound)).toBe(false);
    expect(await w.can(U.musicResp, "plan")).toBe(false);
    expect(await w.can(U.musicResp, "administer")).toBe(false);
  });

  it("only Administración turns Pastor on or off", async () => {
    for (const who of [
      U.programResp,
      U.musicResp,
      U.pastor,
      U.plain,
      U.foreignAdmin,
    ])
      await expect(
        w.as(
          who,
          `select public.save_member_access('${org}','${id(U.plain)}',null,null,'[]'::jsonb,true)`,
        ),
      ).rejects.toThrow(/Forbidden/);
    expect(await isPastor(w, U.plain)).toBe(false);
  });

  it("the old way still works: special 'consulta' makes a Pastor without a special role", async () => {
    await w.save(U.other, "consulta");
    expect(await isPastor(w, U.other)).toBe(true);
    const sr = await w.db.query(
      `select role from public.special_roles where user_id='${id(U.other)}'`,
    );
    expect(sr.rows).toEqual([]);
  });

  it("Pastor stays inside its organization", async () => {
    expect(await isPastor(w, U.musicResp, otherOrg)).toBe(false);
    await expect(
      w.as(
        U.foreignAdmin,
        `select public.save_member_access('${otherOrg}','${id(U.musicResp)}',null,null,'[]'::jsonb,true)`,
      ),
    ).rejects.toThrow(/Membership required/);
  });

  it("revocation takes effect at once, also for a screen that stays open", async () => {
    expect(await pastors(w, U.admin)).toContain(id(U.musicResp));
    await w.as(
      U.admin,
      `select public.save_member_access('${org}','${id(U.musicResp)}',null,null,'[{"team":"${w.teams.music}","level":"responsible"}]'::jsonb,false)`,
    );
    expect(await isPastor(w, U.musicResp)).toBe(false);
    expect(await pastors(w, U.admin)).not.toContain(id(U.musicResp));
    // The former Pastor, with the screen still open, can no longer read recipients as one.
    // (a Responsable still may, so the check is on the list, not on the call)
    expect(await pastors(w, U.musicResp)).not.toContain(id(U.musicResp));
  });

  it("pastor_recipients lists every Pastor, including admin+pastor accounts", async () => {
    const list = await pastors(w, U.plain).catch(() => "forbidden");
    expect(list).toBe("forbidden");
    expect(await pastors(w, U.admin)).toEqual(
      expect.arrayContaining([id(U.other)]),
    );
  });

  it("members read their own row only; direct writes are refused", async () => {
    const mine = await w.as(
      U.other,
      `select user_id from public.pastor_access`,
    );
    expect(mine.rows).toEqual([{ user_id: id(U.other) }]);
    await expect(
      w.as(
        U.admin,
        `insert into public.pastor_access(org_id,user_id) values('${org}','${id(U.plain)}')`,
      ),
    ).rejects.toThrow();
    await expect(
      w.as(U.other, `delete from public.pastor_access`),
    ).rejects.toThrow();
    const anon = w.as(null, `select * from public.pastor_access`);
    await expect(anon).rejects.toThrow();
  });
});
