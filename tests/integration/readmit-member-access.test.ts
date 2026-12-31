import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// A refused account comes back with a team or a role, in one step: before, it
// was let in first and its team could only be chosen afterwards.
const NEW = 14; // asked for access, was refused and never had it
let w: World;

type Call = {
  special?: string | null;
  areas?: { team: string; level: string }[];
  pastor?: boolean;
  expected?: Record<string, string>;
  user?: number;
  inOrg?: string;
};
const readmit = (by: number | null, call: Call = {}) =>
  w.as(
    by,
    `select public.readmit_member_access('${call.inOrg ?? org}','${id(call.user ?? NEW)}',null,${call.special ? `'${call.special}'` : "null"},'${JSON.stringify(call.areas ?? [])}'::jsonb,${call.pastor ?? false},'${JSON.stringify(call.expected ?? {})}'::jsonb,null)`,
  );
const sound = () => [{ team: w.teams.sound, level: "collaborator" }];
const state = async (user = NEW) => ({
  ...(
    await w.db.query<{ status: string; refused: boolean }>(
      `select status, rejected_at is not null refused from public.memberships where org_id='${org}' and user_id='${id(user)}'`,
    )
  ).rows[0],
  teams: (
    await w.db.query<{ team_id: string }>(
      `select team_id::text from public.area_roles where org_id='${org}' and user_id='${id(user)}'`,
    )
  ).rows.map((r) => r.team_id),
});
const refused = { status: "suspended", refused: true, teams: [] };

beforeEach(async () => {
  w = await World.create(1);
  await w.db.exec(
    `update public.profiles set approved_at=null where user_id='${id(NEW)}';
     update public.memberships set status='pending' where org_id='${org}' and user_id='${id(NEW)}';`,
  );
  await w.as(
    U.admin,
    `select public.set_member_status('${org}','${id(NEW)}','suspended')`,
  );
  expect(await state()).toEqual(refused);
});
afterEach(async () => await w.db.close());

describe("readmit_member_access", () => {
  it("lets a refused account in with its team, in one step", async () => {
    await readmit(U.admin, { areas: sound() });
    expect(await state()).toEqual({
      status: "approved",
      refused: false,
      teams: [w.teams.sound],
    });
    // The welcome mail goes out once, as for any approved account.
    const mails = await w.db.query(
      `select 1 from private.mail_outbox where kind='account_approved' and user_id='${id(NEW)}'`,
    );
    expect(mails.rows).toHaveLength(1);
  });

  it("refuses it with nothing, or with only an archived team", async () => {
    await expect(readmit(U.admin)).rejects.toThrow(/Role required/);
    await w.db.exec(
      `update public.teams set active=false where id='${w.teams.sound}'`,
    );
    await expect(readmit(U.admin, { areas: sound() })).rejects.toThrow(
      /Role required/,
    );
    expect(await state()).toEqual(refused);
  });

  it.each([
    ["Pastor", { pastor: true }],
    ["Admin", { special: "admin" }],
  ])("%s is enough", async (_role, call) => {
    await readmit(U.admin, call);
    expect((await state()).status).toBe("approved");
  });

  it("refuses a team of another organisation and missing arguments", async () => {
    await expect(
      readmit(U.admin, {
        areas: [{ team: w.foreignTeam, level: "collaborator" }],
      }),
    ).rejects.toThrow(/Role required/);
    for (const [areas, expected] of [
      ["null", "'{}'::jsonb"],
      ["'{}'::jsonb", "'{}'::jsonb"],
      [`'${JSON.stringify(sound())}'::jsonb`, "null"],
    ])
      await expect(
        w.as(
          U.admin,
          `select public.readmit_member_access('${org}','${id(NEW)}',null,null,${areas},false,${expected},null)`,
        ),
      ).rejects.toThrow();
    expect(await state()).toEqual(refused);
  });

  it("answers the request to review the account and records the return", async () => {
    await w.as(NEW, "select public.request_account_review()");
    await readmit(U.admin, { areas: sound() });
    const open = await w.db.query(
      `select 1 from public.assignment_notifications where kind='account_review_requested' and payload_json->>'resolved' is null`,
    );
    expect(open.rows).toEqual([]);
    const events = await w.db.query<{ status: string }>(
      `select status from public.account_status_events where user_id='${id(NEW)}' order by id desc limit 1`,
    );
    expect(events.rows).toEqual([{ status: "reactivated" }]);
  });

  it("changes nothing when the roles cannot be saved", async () => {
    await expect(
      readmit(U.admin, {
        areas: sound(),
        expected: { [w.teams.music]: "collaborator" },
      }),
    ).rejects.toThrow(/Roles changed/);
    expect(await state()).toEqual(refused);
  });

  it("is only for suspended accounts, and saving roles still refuses them", async () => {
    await expect(
      readmit(U.admin, { user: U.plain, areas: sound() }),
    ).rejects.toThrow(/Not a suspended account/);
    // A page opened before the suspension must not let the person back in.
    await expect(
      w.as(
        U.admin,
        `select public.save_member_access_guarded('${org}','${id(NEW)}',null,null,'${JSON.stringify(sound())}'::jsonb,false,'{}'::jsonb,null)`,
      ),
    ).rejects.toThrow(/Suspended account/);
    expect(await state()).toEqual(refused);
  });

  it.each([
    ["a Responsable", U.musicResp],
    ["the refused account itself", NEW],
    ["an Admin of another organisation", U.foreignAdmin],
  ])("%s cannot call it", async (_who, by) => {
    await expect(readmit(by, { areas: sound() })).rejects.toThrow(/Forbidden/);
    expect(await state()).toEqual(refused);
  });

  it("nobody signed out can call it, nor an Admin through their own organisation", async () => {
    await expect(readmit(null, { areas: sound() })).rejects.toThrow(
      /permission denied for function/,
    );
    await expect(
      readmit(U.foreignAdmin, { areas: sound(), inOrg: otherOrg }),
    ).rejects.toThrow(/Not a suspended account/);
    expect(await state()).toEqual(refused);
  });
});
