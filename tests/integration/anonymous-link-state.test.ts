import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { World, U, id, org } from "../helpers/access-world";

// S7: `/unirse` without a session. The database says only whether a link can
// still be used: never the team, the organization, the person or the level.
let w: World;
let seq = 0;
beforeAll(async () => {
  w = await World.create();
}, 120_000);
afterAll(async () => await w?.db.close());

async function link(set = "") {
  const token = createHash("sha256").update(`link-${++seq}`).digest("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  await w.db.exec(
    `insert into public.member_invite_links(id,org_id,team_id,token_hash,created_by)
     values('${id(800 + seq)}','${org}','${w.teams.music}','${hash}','${id(U.admin)}')`,
  );
  if (set)
    await w.db.exec(
      `update public.member_invite_links set ${set} where id='${id(800 + seq)}'`,
    );
  return token;
}
const state = async (token: string, by: number | null = null) =>
  (
    await w.as<{ s: string }>(
      by,
      `select public.member_link_state('${token}') s`,
    )
  ).rows[0].s;

describe("member_link_state", () => {
  it("tells an anonymous visitor why a link no longer works, in one word", async () => {
    expect(await state(await link())).toBe("pending");
    expect(
      await state(await link(`redeemed_at=now(),redeemed_by='${id(U.plain)}'`)),
    ).toBe("accepted");
    expect(await state(await link("cancelled_at=now()"))).toBe("cancelled");
    expect(
      await state(await link("expires_at=now()-interval '1 minute'")),
    ).toBe("expired");
    expect(await state("a".repeat(64))).toBe("invalid");
    expect(await state("short")).toBe("invalid");
  });

  it("says nothing about the record of a person link", async () => {
    const person = id(900);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name,active)
         values('${person}','${org}','Juan','Ficticio',false);
       insert into public.team_memberships(org_id,team_id,person_id)
         values('${org}','${w.teams.music}','${person}')`,
    );
    const token = await link(`person_id='${person}'`);
    expect(await state(token)).toBe("unusable");
  });

  it("does not call a link unusable to anon over the person's own invitation", async () => {
    const person = id(901);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name)
         values('${person}','${org}','Lía','Ficticia');
       insert into public.team_memberships(org_id,team_id,person_id)
         values('${org}','${w.teams.music}','${person}');
       insert into public.directory_access_requests(org_id,person_id,email,requested_role,status,user_id,created_by,expires_at)
         values('${org}','${person}','lia@example.invalid','member','pending','${id(U.plain)}','${id(U.admin)}',now()+interval '1 day')`,
    );
    const token = await link(`person_id='${person}'`);
    // Without a session nobody knows who is asking: redeeming decides.
    expect(await state(token)).toBe("pending");
    expect(await state(token, U.plain)).toBe("pending");
    expect(await state(token, U.musicCollab)).toBe("unusable");
  });

  it("answers a signed-in caller the same, and keeps the preview closed to anon", async () => {
    const token = await link();
    expect(await state(token, U.plain)).toBe("pending");
    await expect(
      w.as(null, `select public.peek_member_link('${token}')`),
    ).rejects.toThrow(/permission denied/);
  });
});
