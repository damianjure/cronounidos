import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// F1.3 (faltafinal): controlled-write checks, local PGlite only, fictitious data.
// Already covered elsewhere and NOT repeated here:
//  - approve_member roles/leader/member/planner+editor «Invalid role»:
//    approve-member-model.test.ts
//  - team roster add/remove with and without permission:
//    team-membership-access.test.ts, member-removal.test.ts
//  - permission_grants guard when the actor IS an administrator:
//    permission-grants-guard.test.ts
// What was missing: non-administrators calling approve_member, and API callers
// without «administer» writing permission_grants directly.
let w: World;
beforeAll(async () => {
  w = await World.create(2);
}, 120_000);
afterAll(async () => await w.db.close());

const grantCount = async (user: number) =>
  (
    await w.db.query<{ n: number }>(
      `select count(*)::int n from public.permission_grants where subject_user_id='${id(user)}'`,
    )
  ).rows[0].n;

describe("approve_member is administration-only", () => {
  const approve = (by: number | null, user: number, role: string) =>
    w.as(by, `select public.approve_member('${org}','${id(user)}','${role}')`);

  it("a team responsible, a collaborator and a plain member are refused with «Forbidden»", async () => {
    await w.save(U.musicResp, null, [
      { team: w.teams.music, level: "responsible" },
    ]);
    await w.save(U.musicCollab, null, [
      { team: w.teams.music, level: "collaborator" },
    ]);
    for (const by of [U.musicResp, U.musicCollab, U.plain]) {
      await expect(approve(by, U.viewer, "member")).rejects.toThrow(
        /Forbidden/,
      );
      await expect(approve(by, U.viewer, "admin")).rejects.toThrow(/Forbidden/);
    }
    expect(await w.grants(U.viewer)).toEqual([]);
  });

  it("an administrator of another organization is refused", async () => {
    await expect(approve(U.foreignAdmin, U.viewer, "member")).rejects.toThrow(
      /Forbidden/,
    );
    expect(await w.grants(U.viewer)).toEqual([]);
  });

  it("anon cannot run it", async () => {
    await expect(approve(null, U.viewer, "member")).rejects.toThrow(
      /permission denied|Forbidden/,
    );
  });
});

describe("permission_grants cannot be written directly by non-administrators", () => {
  const insert = (by: number | null, user: number, perm: string) =>
    w.as(
      by,
      `insert into public.permission_grants(org_id,subject_user_id,permission,granted_by) values('${org}','${id(user)}','${perm}',${by === null ? "null" : `'${id(by)}'`})`,
    );

  it("a plain user cannot grant themself «administer»", async () => {
    await expect(insert(U.plain, U.plain, "administer")).rejects.toThrow(
      /row-level security|Forbidden|permission denied/,
    );
    expect(await w.can(U.plain, "administer")).toBe(false);
  });

  it("a team responsible cannot grant anyone an org-wide permission", async () => {
    await expect(insert(U.musicResp, U.viewer, "plan")).rejects.toThrow(
      /row-level security|Forbidden|permission denied/,
    );
    expect(await grantCount(U.viewer)).toBe(0);
  });

  it("an administrator of another organization cannot grant in this one", async () => {
    await expect(
      insert(U.foreignAdmin, U.viewer, "administer"),
    ).rejects.toThrow(/row-level security|Forbidden|permission denied/);
    expect(await grantCount(U.viewer)).toBe(0);
  });

  it("anon cannot insert", async () => {
    await expect(insert(null, U.viewer, "administer")).rejects.toThrow(
      /row-level security|Forbidden|permission denied/,
    );
    expect(await grantCount(U.viewer)).toBe(0);
  });

  it("a non-administrator can neither edit nor delete an existing grant (RLS hides it: 0 rows)", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.other)}','read_people')`,
    );
    const before = await w.grants(U.other);
    for (const by of [U.plain, U.musicResp, U.foreignAdmin]) {
      const upd = await w.as(
        by,
        `update public.permission_grants set permission='administer' where subject_user_id='${id(U.other)}' returning id`,
      );
      expect(upd.rows).toHaveLength(0);
      const del = await w.as(
        by,
        `delete from public.permission_grants where subject_user_id='${id(U.other)}' returning id`,
      );
      expect(del.rows).toHaveLength(0);
    }
    expect(await w.grants(U.other)).toEqual(before);
  });

  it("the holder of a grant cannot raise their own (reads it, still cannot update it)", async () => {
    const upd = await w.as(
      U.other,
      `update public.permission_grants set permission='administer' where subject_user_id='${id(U.other)}' returning id`,
    );
    expect(upd.rows).toHaveLength(0);
    expect(await w.can(U.other, "administer")).toBe(false);
  });
});
