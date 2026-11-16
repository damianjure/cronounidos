import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// CONF-11 — can_staff_meeting must say yes exactly when get_meeting_staffing
// would answer instead of raising Forbidden, for every kind of account.
let w: World;
const meeting = id(300),
  foreign = id(301);
beforeAll(async () => {
  w = await World.create();
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: w.teams.sound, level: "collaborator" },
  ]);
  await w.save(U.pastor, "consulta", []);
  await w.save(U.viewer, null, []);
  await w.db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo ficticio',current_date+5,'10:00'),('${foreign}','${otherOrg}','Otra',current_date+5,'10:00')`,
  );
});
afterAll(async () => await w.db.close());

const allowedByStaffing = async (u: number | null) => {
  try {
    await w.as(u, `select public.get_meeting_staffing('${meeting}')`);
    return true;
  } catch {
    return false;
  }
};
const can = async (u: number | null, m = meeting) =>
  (await w.as<{ ok: boolean }>(u, `select public.can_staff_meeting('${m}') ok`))
    .rows[0].ok;

describe("can_staff_meeting", () => {
  it("agrees with get_meeting_staffing for every account", async () => {
    let yes = 0;
    for (const u of Object.values(U)) {
      const expected = await allowedByStaffing(u);
      expect(await can(u), `user ${u}`).toBe(expected);
      if (expected) yes++;
    }
    expect(yes).toBeGreaterThan(0);
  });
  it("is false for an unknown meeting and refuses anon", async () => {
    expect(await can(U.admin, id(999))).toBe(false);
    await expect(can(null)).rejects.toThrow(/permission denied/);
  });
  it("never crosses organizations", async () => {
    expect(await can(U.admin, foreign)).toBe(false);
    expect(await can(U.foreignAdmin, meeting)).toBe(false);
  });
});
