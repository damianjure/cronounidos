import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, meeting, P, U, id, org } from "../helpers/e18-world";

// S23: cancelling a meeting tells each person once, however many posts they
// had; the one mail still names every post.
let x: Awaited<ReturnType<typeof e18World>>;
const notices = async (user: number, kind = "meeting_cancelled") =>
  (
    await x.w.db.query<{ n: number }>(
      `select count(*)::int n from public.assignment_notifications
        where user_id='${id(user)}' and meeting_id='${meeting}' and kind='${kind}'`,
    )
  ).rows[0].n;
const post = (n: number, role: string, person: string) =>
  `insert into public.roles(id,org_id,team_id,name) values('${id(910 + n)}','${org}','${x.teams.music}','${role}');
   insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
     values('${id(920 + n)}','${org}','${meeting}','${x.teams.music}','${id(910 + n)}','required',1);
   insert into public.assignments(id,org_id,meeting_id,position_id,person_id)
     values('${id(930 + n)}','${org}','${meeting}','${id(920 + n)}','${person}');`;
const setStatus = (status: string) =>
  x.w.db.exec(
    `update public.meetings set status='${status}' where id='${meeting}'`,
  );

beforeAll(async () => {
  x = await e18World();
  await x.w.db.exec(
    post(1, "Guitarra de prueba", P.musicCollab) +
      post(2, "Coros de prueba", P.musicCollab) +
      post(3, "Bajo de prueba", P.musicResp),
  );
}, 120_000);
afterAll(async () => await x?.w.db.close());

describe("cancelled meeting", () => {
  it("writes one notice per person, and one mail with every post", async () => {
    await setStatus("cancelled");
    expect(await notices(U.musicCollab)).toBe(1);
    expect(await notices(U.musicResp)).toBe(1);
    const mails = (
      await x.w.db.query<{ n: number }>(
        `select jsonb_array_length(items) n from private.assignment_email_outbox
          where user_id='${id(U.musicCollab)}' and kind='meeting_cancelled'`,
      )
    ).rows;
    expect(mails).toEqual([{ n: 2 }]);
  });

  it("still tells them when it is published and cancelled again", async () => {
    await setStatus("published");
    await setStatus("cancelled");
    expect(await notices(U.musicCollab)).toBe(2);
  });
});
