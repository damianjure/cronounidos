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
const EXPIRY = "2026-12-01T12:00:00Z";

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
