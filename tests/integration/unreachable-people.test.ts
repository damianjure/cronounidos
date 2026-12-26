import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, P, U, id, org } from "../helpers/e18-world";
import { otherOrg } from "../helpers/access-world";

// S14 + S15: who no notice can reach, and only as much as the caller may act on.
let x: Awaited<ReturnType<typeof e18World>>;
beforeAll(async () => {
  x = await e18World();
  await x.w.db.exec(
    `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.musicCollab)}'`,
  );
  await x.w.as(
    U.admin,
    `select public.delete_member_account('${org}','${id(U.plain)}',true)`,
  );
}, 120_000);
afterAll(async () => await x?.w.db.close());

const read = async (by: number | null, of = org) =>
  Object.fromEntries(
    (
      await x.w.as<{ person_id: string; reason: string }>(
        by,
        `select person_id,reason from public.unreachable_people('${of}')`,
      )
    ).rows.map((r) => [r.person_id, r.reason]),
  );

describe("unreachable_people", () => {
  it("tells whoever edits meetings about the whole organization", async () => {
    for (const by of [U.admin, U.programResp])
      expect(await read(by)).toEqual({
        [P.noAccount]: "none",
        [P.musicCollab]: "blocked",
        [P.plain]: "blocked",
      });
  });

  it("tells whoever only assigns about the people of those teams", async () => {
    expect(await read(U.musicResp)).toEqual({
      [P.noAccount]: "none",
      [P.musicCollab]: "blocked",
    });
    expect(await read(U.soundResp)).toEqual({});
  });

  it("refuses everybody else", async () => {
    for (const by of [U.soundCollab, U.viewer, U.foreignAdmin])
      await expect(read(by)).rejects.toThrow(/Forbidden/);
    await expect(read(U.admin, otherOrg)).rejects.toThrow(/Forbidden/);
    await expect(read(null)).rejects.toThrow(/permission denied/);
  });
});
