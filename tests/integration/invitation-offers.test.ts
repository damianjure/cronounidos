import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E16 T2: invitation_team_offers. A team in an invitation is an OFFER the
// invited person accepts; the table is read-only for everyone (writes go
// through definer functions) and pending invitations that existed before the
// migration are converted keeping their original expiry (owner decision P4).
const FIRST = "20261122090000";
let w: World;
let t: Record<string, string>;
const person = (n: number) => id(2000 + n);
const user = (n: number) => id(3000 + n);
const mail = (n: number) => `u${n}@example.invalid`;
// Relative: a fixed date turns these offers into expired ones once it passes.
const EXPIRY = new Date(Date.now() + 30 * 86_400_000).toISOString();

async function seedPending(n: number, areas: [string, string][]) {
  await w.db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${user(n)}','${mail(n)}',now());
     insert into public.memberships(org_id,user_id,status) values('${org}','${user(n)}','pending');
     insert into public.people(id,org_id,first_name,last_name) values('${person(n)}','${org}','Persona','N${n}');
     insert into public.directory_access_requests(org_id,person_id,email,special_role,area_levels,created_by,status,user_id,invited_at,expires_at)
     values('${org}','${person(n)}','${mail(n)}',null,'${JSON.stringify(areas.map(([team, level]) => ({ team, level })))}'::jsonb,'${id(U.admin)}','pending','${user(n)}',now(),'${EXPIRY}')`,
  );
}
const asUser = async <T = Record<string, unknown>>(
  sub: string | null,
  sql: string,
) => {
  await w.db.exec(
    `set role ${sub === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${sub ?? ""}',false)`,
  );
  try {
    return await w.db.query<T>(sql);
  } finally {
    await w.db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
};

beforeAll(async () => {
  w = await World.create(0, FIRST);
  t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await seedPending(1, [
    [t.music, "collaborator"],
    [t.sound, "responsible"],
  ]);
  await seedPending(2, [[t.music, "collaborator"]]);
  await w.applyFrom(FIRST);
});
afterAll(async () => await w.db.close());

describe("invitation_team_offers", () => {
  it("converts a pending invitation into one pending offer per team, keeping the original expiry", async () => {
    const rows = (
      await w.db.query<{
        team_id: string;
        level: string;
        status: string;
        expires_at: string;
        user_id: string;
      }>(
        `select team_id, level, status, expires_at::text, user_id from public.invitation_team_offers where person_id='${person(1)}' order by level`,
      )
    ).rows;
    expect(rows.map((r) => [r.team_id, r.level, r.status])).toEqual([
      [t.music, "collaborator", "pending"],
      [t.sound, "responsible", "pending"],
    ]);
    for (const r of rows) {
      expect(new Date(r.expires_at).toISOString()).toBe(
        new Date(EXPIRY).toISOString(),
      );
      expect(r.user_id).toBe(user(1));
    }
  });

  it("the invited person sees their offers and not another person's", async () => {
    const mine = await asUser(
      user(1),
      "select person_id from public.invitation_team_offers",
    );
    expect(mine.rows.length).toBe(2);
    expect(
      mine.rows.every(
        (r) => (r as { person_id: string }).person_id === person(1),
      ),
    ).toBe(true);
  });

  it("who invited and Administración read them; an unrelated Responsable does not", async () => {
    const q = "select 1 from public.invitation_team_offers";
    expect((await w.as(U.admin, q)).rows.length).toBe(3);
    // The seeded invitations were created by the administrator.
    expect((await w.as(U.musicResp, q)).rows.length).toBe(0);
    expect((await w.as(U.plain, q)).rows.length).toBe(0);
  });

  it("anon reads nothing", async () => {
    await expect(
      asUser(null, "select 1 from public.invitation_team_offers"),
    ).rejects.toThrow();
  });

  it("nobody writes the table directly", async () => {
    await expect(
      w.as(
        U.admin,
        `update public.invitation_team_offers set status='accepted'`,
      ),
    ).rejects.toThrow();
    await expect(
      asUser(
        user(1),
        `update public.invitation_team_offers set status='accepted'`,
      ),
    ).rejects.toThrow();
  });

  it("nobody inserts or deletes directly, nor calls the helper", async () => {
    const ins = `insert into public.invitation_team_offers(org_id,request_id,person_id,user_id,team_id,level,expires_at,created_by) select org_id,request_id,person_id,user_id,team_id,level,expires_at,created_by from public.invitation_team_offers limit 1`;
    await expect(w.as(U.admin, ins)).rejects.toThrow();
    await expect(
      w.as(U.admin, "delete from public.invitation_team_offers"),
    ).rejects.toThrow();
    await expect(
      asUser(user(1), "delete from public.invitation_team_offers"),
    ).rejects.toThrow();
    await expect(
      w.as(U.admin, `select private.create_offers_for_request('${id(1)}')`),
    ).rejects.toThrow();
  });

  it("who created the invitation reads its offers, another account's not", async () => {
    await w.db.exec(
      `update public.invitation_team_offers set created_by='${id(U.musicResp)}' where person_id='${person(2)}'`,
    );
    const q = "select person_id from public.invitation_team_offers";
    expect((await w.as(U.musicResp, q)).rows.length).toBe(1);
    expect((await asUser(user(2), q)).rows.length).toBe(1);
    expect(
      (await asUser(user(1), q)).rows.every(
        (r) => (r as { person_id: string }).person_id === person(1),
      ),
    ).toBe(true);
  });

  it("creates nothing for Administración by invitation, legacy requests, or an invitation not yet registered; and is idempotent", async () => {
    const mk = async (
      n: number,
      special: string | null,
      role: string | null,
      uid: boolean,
      status = "pending",
    ) => {
      await w.db.exec(
        `insert into auth.users(id,email,email_confirmed_at) values('${user(n)}','${mail(n)}',now());
         insert into public.people(id,org_id,first_name,last_name) values('${person(n)}','${org}','P','N${n}');
         insert into public.directory_access_requests(org_id,person_id,email,special_role,requested_role,team_id,area_levels,created_by,status,user_id,invited_at,expires_at)
         values('${org}','${person(n)}','${mail(n)}',${special ? `'${special}'` : "null"},${role ? `'${role}'` : "null"},${role === "leader" ? `'${t.music}'` : "null"},${role ? "'[]'" : `'[{"team":"${t.music}","level":"collaborator"}]'`}::jsonb,'${id(U.admin)}','${status}',${uid ? `'${user(n)}'` : "null"},now(),now()+interval '1 day')
         returning id`,
      );
      return (
        await w.db.query<{ id: string }>(
          `select id from public.directory_access_requests where person_id='${person(n)}'`,
        )
      ).rows[0].id;
    };
    const count = async (n: number) =>
      (
        await w.db.query(
          `select 1 from public.invitation_team_offers where person_id='${person(n)}'`,
        )
      ).rows.length;
    const fn = async (rid: string) =>
      (
        await w.db.query<{ n: number }>(
          `select private.create_offers_for_request('${rid}') n`,
        )
      ).rows[0].n;
    expect(await fn(await mk(10, "admin", null, true))).toBe(0);
    expect(await fn(await mk(11, null, "leader", true))).toBe(0);
    expect(await fn(await mk(12, null, null, false))).toBe(0);
    const ok = await mk(13, null, null, true);
    expect(await fn(ok)).toBe(1);
    expect(await fn(ok)).toBe(0);
    expect([
      await count(10),
      await count(11),
      await count(12),
      await count(13),
    ]).toEqual([0, 0, 0, 1]);
    // Converting grants nothing.
    expect(
      (
        await w.db.query(
          `select 1 from public.area_roles where user_id='${user(13)}'`,
        )
      ).rows.length,
    ).toBe(0);
  });
});

// E16 T4/T5: answering and cancelling offers, one team at a time.
describe("answering and cancelling offers", () => {
  const mailN = (n: number) => `r${n}@example.invalid`;
  const perm = (n: number) => id(2100 + n);
  const acct = (n: number) => id(3100 + n);
  const rpc = async <T = Record<string, unknown>>(sub: string, sql: string) =>
    (await asUser<{ r: T }>(sub, sql)).rows[0].r;

  /** An invited account with its offers (admin invites; the account is registered). */
  async function invited(
    n: number,
    areas: [string, string][],
    opts: { by?: number; verified?: boolean; roster?: string } = {},
  ) {
    const by = opts.by ?? U.admin;
    await w.db.exec(
      `insert into auth.users(id,email,email_confirmed_at) values('${acct(n)}','${mailN(n)}',${opts.verified === false ? "null" : "now()"});
       update public.profiles set first_name='Persona',last_name='R${n}',display_name='Persona R${n}' where user_id='${acct(n)}';
       insert into public.people(id,org_id,first_name,last_name) values('${perm(n)}','${org}','Persona','R${n}');
       ${opts.roster ? `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${opts.roster}','${perm(n)}');` : ""}`,
    );
    const lv = JSON.stringify(areas.map(([team, level]) => ({ team, level })));
    const req = (
      await w.as<{ r: string }>(
        by,
        `select public.invite_person_access('${org}','${perm(n)}','${mailN(n)}',null,'${lv}'::jsonb) r`,
      )
    ).rows[0].r;
    const claimed = (
      await w.as<{ r: { attemptId: string } }>(
        by,
        `select public.claim_directory_invitation('${org}','${req}') r`,
      )
    ).rows[0].r;
    await w.as(
      by,
      `select public.finish_directory_invitation('${org}','${req}','${claimed.attemptId}','${acct(n)}',true)`,
    );
    return req;
  }
  const offerIds = async (n: number) =>
    (
      await w.db.query<{ id: string; team_id: string }>(
        `select id, team_id from public.invitation_team_offers where user_id='${acct(n)}' order by level, team_id`,
      )
    ).rows;
  const offerOf = async (n: number, team: string) =>
    (await offerIds(n)).find((o) => o.team_id === team)!.id;
  const respond = (n: number, offer: string, accept: boolean) =>
    rpc<{ ok: boolean; reason?: string }>(
      acct(n),
      `select public.respond_invitation_offer('${offer}',${accept}) r`,
    );
  const stateOf = async (offer: string) =>
    (
      await w.db.query<{ status: string }>(
        `select status from public.invitation_team_offers where id='${offer}'`,
      )
    ).rows[0].status;
  const rolesOf = async (n: number) =>
    (
      await w.db.query<{ k: string }>(
        `select (case team_id when '${t.music}' then 'music' when '${t.sound}' then 'sound' end)||':'||level k from public.area_roles where user_id='${acct(n)}' order by 1`,
      )
    ).rows.map((r) => r.k);
  const notices = async (user: string, kind: string) =>
    (
      await w.db.query(
        `select 1 from public.assignment_notifications where user_id='${user}' and kind='${kind}'`,
      )
    ).rows.length;

  it("accepting one team activates only that one and tells who invited", async () => {
    await invited(101, [
      [t.music, "collaborator"],
      [t.sound, "collaborator"],
    ]);
    const music = await offerOf(101, t.music);
    expect(await respond(101, music, true)).toMatchObject({ ok: true });
    expect(await rolesOf(101)).toEqual(["music:collaborator"]);
    expect(await stateOf(music)).toBe("accepted");
    expect(await stateOf(await offerOf(101, t.sound))).toBe("pending");
    expect(await notices(id(U.admin), "invitation_accepted")).toBe(1);
    const roster = await w.db.query(
      `select 1 from public.team_memberships where person_id='${perm(101)}' and team_id='${t.music}'`,
    );
    expect(roster.rows.length).toBe(1);
  });

  it("answering twice changes and notifies nothing more", async () => {
    const music = await offerOf(101, t.music);
    expect(await respond(101, music, true)).toMatchObject({ ok: false });
    expect(await rolesOf(101)).toEqual(["music:collaborator"]);
    expect(await notices(id(U.admin), "invitation_accepted")).toBe(1);
  });

  it("rejecting keeps what the account had and tells who invited", async () => {
    const sound = await offerOf(101, t.sound);
    expect(await respond(101, sound, false)).toMatchObject({ ok: true });
    expect(await stateOf(sound)).toBe("rejected");
    expect(await rolesOf(101)).toEqual(["music:collaborator"]);
    expect(await notices(id(U.admin), "invitation_rejected")).toBe(1);
  });

  it("nobody answers someone else's offer", async () => {
    await invited(102, [[t.music, "collaborator"]]);
    const o = await offerOf(102, t.music);
    await expect(respond(101, o, true)).rejects.toThrow();
    expect(await stateOf(o)).toBe("pending");
    await expect(
      asUser(null, `select public.respond_invitation_offer('${o}',true)`),
    ).rejects.toThrow();
  });

  it("an expired offer grants nothing", async () => {
    await invited(103, [[t.music, "collaborator"]]);
    const o = await offerOf(103, t.music);
    await w.db.exec(
      `update public.invitation_team_offers set expires_at=now()-interval '1 minute' where id='${o}'`,
    );
    expect(await respond(103, o, true)).toMatchObject({
      ok: false,
      reason: "expired",
    });
    expect(await rolesOf(103)).toEqual([]);
    expect(await stateOf(o)).toBe("expired");
  });

  it("an unverified email cannot accept", async () => {
    await invited(104, [[t.music, "collaborator"]], { verified: false });
    const o = await offerOf(104, t.music);
    expect(await respond(104, o, true)).toMatchObject({
      ok: false,
      reason: "unverified",
    });
    expect(await rolesOf(104)).toEqual([]);
  });

  it("cancelling one team leaves the accepted ones alone and tells the person", async () => {
    await invited(105, [
      [t.music, "collaborator"],
      [t.sound, "collaborator"],
    ]);
    const music = await offerOf(105, t.music);
    const sound = await offerOf(105, t.sound);
    await respond(105, music, true);
    // A Responsable who did not create it cannot cancel; the creator can.
    await expect(
      w.as(U.musicResp, `select public.cancel_invitation_offer('${sound}')`),
    ).rejects.toThrow();
    const c = await w.as<{ r: boolean }>(
      U.admin,
      `select public.cancel_invitation_offer('${sound}') r`,
    );
    expect(c.rows[0].r).toBe(true);
    expect(await stateOf(sound)).toBe("cancelled");
    expect(await stateOf(music)).toBe("accepted");
    expect(await rolesOf(105)).toEqual(["music:collaborator"]);
    expect(await notices(acct(105), "invitation_cancelled")).toBe(1);
    expect(await respond(105, sound, true)).toMatchObject({ ok: false });
    expect(await rolesOf(105)).toEqual(["music:collaborator"]);
    // Cancelling the accepted one is not possible.
    const again = await w.as<{ r: boolean }>(
      U.admin,
      `select public.cancel_invitation_offer('${music}') r`,
    );
    expect(again.rows[0].r).toBe(false);
  });

  it("another account's email, a revoked inviter and anon are refused", async () => {
    await invited(110, [[t.music, "collaborator"]], {
      by: U.musicResp,
      roster: t.music,
    });
    const o = await offerOf(110, t.music);
    // The account's email is no longer the invited one.
    await w.db.exec(
      `update auth.users set email='otro@example.invalid' where id='${acct(110)}'`,
    );
    expect(await respond(110, o, true)).toMatchObject({
      ok: false,
      reason: "email_mismatch",
    });
    await w.db.exec(
      `update auth.users set email='${mailN(110)}' where id='${acct(110)}'`,
    );
    // The inviter lost the right in the meantime.
    await w.db.exec(
      `delete from public.area_roles where user_id='${id(U.musicResp)}'`,
    );
    expect(await respond(110, o, true)).toMatchObject({
      ok: false,
      reason: "inviter_revoked",
    });
    expect(await rolesOf(110)).toEqual([]);
    await expect(
      asUser(null, `select public.respond_invitation_offer('${o}',true)`),
    ).rejects.toThrow();
    await expect(
      asUser(null, `select public.cancel_invitation_offer('${o}')`),
    ).rejects.toThrow();
    await expect(
      asUser(null, "select * from public.my_invitation_offers()"),
    ).rejects.toThrow();
    // Restore the world for the next tests.
    await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  });

  it("an offer that came from a one-use link can be accepted, and activates the team", async () => {
    await w.db.exec(
      `insert into auth.users(id,email,email_confirmed_at) values('${acct(120)}','${mailN(120)}',now());
       update public.profiles set first_name='Persona',last_name='R120',display_name='Persona R120' where user_id='${acct(120)}';
       insert into public.memberships(org_id,user_id,status) values('${org}','${acct(120)}','pending');`,
    );
    const l = (
      await w.as<{ r: { token: string } }>(
        U.musicResp,
        `select public.create_member_link('${org}','${t.music}') r`,
      )
    ).rows[0].r;
    const joined = await rpc<{ joined: boolean }>(
      acct(120),
      `select public.redeem_member_link('${l.token}') r`,
    );
    expect(joined.joined).toBe(true);
    expect(await rolesOf(120)).toEqual([]);
    const o = await offerOf(120, t.music);
    expect(await respond(120, o, true)).toMatchObject({ ok: true });
    expect(await rolesOf(120)).toEqual(["music:collaborator"]);
    const roster = await w.db.query(
      `select 1 from public.team_memberships tm join public.profiles p on p.person_id=tm.person_id where p.user_id='${acct(120)}' and tm.team_id='${t.music}'`,
    );
    expect(roster.rows.length).toBe(1);
  });

  it("my_invitation_offers lists only my pending offers, with the team name", async () => {
    await invited(106, [[t.sound, "responsible"]]);
    const rows = await rpc<{ team: string; level: string }[]>(
      acct(106),
      "select coalesce(jsonb_agg(to_jsonb(o)),'[]'::jsonb) r from public.my_invitation_offers() o",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ level: "responsible" });
    expect(typeof rows[0].team).toBe("string");
    const none = await rpc<unknown[]>(
      acct(105),
      "select coalesce(jsonb_agg(to_jsonb(o)),'[]'::jsonb) r from public.my_invitation_offers() o",
    );
    expect(none).toHaveLength(0);
  });

  // E16 T6: who invited is told when the account is activated, and the history is
  // readable by Administración (all) and by whoever created each invitation.
  describe("history and notices", () => {
    const mailN = (n: number) => `r${n}@example.invalid`;
    void mailN;
    const claimAs = (n: number) =>
      rpc<{ approved: boolean }>(
        acct(n),
        "select public.claim_my_invitation() r",
      );
    const history = async (as: number | null) =>
      (
        await (as === null
          ? asUser(null, `select * from public.invitation_history('${org}')`)
          : w.as(as, `select * from public.invitation_history('${org}')`))
      ).rows as {
        person: string;
        invited_by: string;
        team: string | null;
        level: string | null;
        offer_status: string | null;
        request_status: string;
        activated_at: string | null;
      }[];

    it("activating the account tells who invited, once", async () => {
      await invited(201, [[t.music, "collaborator"]], {
        by: U.musicResp,
        roster: t.music,
      });
      expect(await claimAs(201)).toMatchObject({ approved: true });
      expect(await claimAs(201)).toMatchObject({ approved: false });
      expect(await notices(id(U.musicResp), "invitation_activated")).toBe(1);
    });

    it("Administración reads every invitation; the creator reads only their own", async () => {
      await w.save(U.soundResp, null, [
        { team: t.sound, level: "responsible" },
      ]);
      await invited(202, [[t.sound, "collaborator"]], {
        by: U.soundResp,
        roster: t.sound,
      });
      const all = await history(U.admin);
      expect(all.some((h) => h.person.includes("R201"))).toBe(true);
      expect(all.some((h) => h.person.includes("R202"))).toBe(true);
      const mine = await history(U.musicResp);
      expect(mine.some((h) => h.person.includes("R201"))).toBe(true);
      expect(mine.some((h) => h.person.includes("R202"))).toBe(false);
      expect(await history(U.plain)).toEqual([]);
      const row = all.find((h) => h.person.includes("R201"))!;
      expect(row).toMatchObject({
        level: "collaborator",
        offer_status: "pending",
        request_status: "approved",
      });
      expect(row.activated_at).not.toBeNull();
      expect(row.invited_by).toBeTruthy();
    });

    it("anon cannot read it", async () => {
      await expect(history(null)).rejects.toThrow();
    });
  });

  describe("an account that already exists", () => {
    /** An approved account that is Integrante of music, then invited as `level`. */
    async function existing(n: number, level: string) {
      await w.db.exec(
        `insert into auth.users(id,email,email_confirmed_at) values('${acct(n)}','${mailN(n)}',now());
         update public.profiles set first_name='Persona',last_name='R${n}',display_name='Persona R${n}' where user_id='${acct(n)}';
         insert into public.people(id,org_id,first_name,last_name) values('${perm(n)}','${org}','Persona','R${n}');
         insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${t.music}','${perm(n)}');
         insert into public.memberships(org_id,user_id,status) values('${org}','${acct(n)}','approved');`,
      );
      await w.as(
        U.admin,
        `select public.save_member_access('${org}','${acct(n)}','${perm(n)}',null,'[{"team":"${t.music}","level":"collaborator"}]'::jsonb)`,
      );
      const req = (
        await w.as<{ r: string }>(
          U.admin,
          `select public.invite_person_access('${org}','${perm(n)}','${mailN(n)}',null,'[{"team":"${t.music}","level":"${level}"}]'::jsonb) r`,
        )
      ).rows[0].r;
      const c = (
        await w.as<{ r: { attemptId: string } }>(
          U.admin,
          `select public.claim_directory_invitation('${org}','${req}') r`,
        )
      ).rows[0].r;
      await w.as(
        U.admin,
        `select public.finish_directory_invitation('${org}','${req}','${c.attemptId}','${acct(n)}',true)`,
      );
    }

    it("going from Integrante to Responsable is an offer: nothing changes until accepted", async () => {
      await existing(301, "responsible");
      await rpc(acct(301), "select public.claim_my_invitation() r");
      expect(await rolesOf(301)).toEqual(["music:collaborator"]);
      const o = await offerOf(301, t.music);
      expect(await respond(301, o, true)).toMatchObject({ ok: true });
      expect(await rolesOf(301)).toEqual(["music:responsible"]);
    });

    it("rejecting the raise keeps the level it had", async () => {
      await existing(302, "responsible");
      const o = await offerOf(302, t.music);
      expect(await respond(302, o, false)).toMatchObject({ ok: true });
      expect(await rolesOf(302)).toEqual(["music:collaborator"]);
    });

    it("lowering a level or leaving a team applies at once and tells the person; raising or repeating does not", async () => {
      const set = (areas: string) =>
        w.as(
          U.admin,
          `select public.save_member_access('${org}','${acct(301)}','${perm(301)}',null,'${areas}'::jsonb)`,
        );
      const noticesNow = () => notices(acct(301), "access_reduced");
      await set(`[{"team":"${t.music}","level":"responsible"}]`);
      expect(await noticesNow()).toBe(0);
      await set(`[{"team":"${t.music}","level":"collaborator"}]`);
      expect(await rolesOf(301)).toEqual(["music:collaborator"]);
      expect(await noticesNow()).toBe(1);
      await set(`[{"team":"${t.music}","level":"collaborator"}]`);
      expect(await noticesNow()).toBe(1);
      await set("[]");
      expect(await rolesOf(301)).toEqual([]);
      expect(await noticesNow()).toBe(2);
    });

    it("a non administrator cannot use the editor, and editing oneself notices nothing", async () => {
      await expect(
        w.as(
          U.musicResp,
          `select public.save_member_access('${org}','${acct(301)}','${perm(301)}',null,'[]'::jsonb)`,
        ),
      ).rejects.toThrow();
      const before = await notices(id(U.admin), "access_reduced");
      await w.as(
        U.admin,
        `select public.save_member_access('${org}','${id(U.admin)}',null,'admin','[]'::jsonb)`,
      );
      expect(await notices(id(U.admin), "access_reduced")).toBe(before);
    });
  });
});
