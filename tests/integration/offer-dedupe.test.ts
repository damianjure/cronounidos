import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// F1-18 (decisión del propietario, 19/11/2026): una persona no puede tener dos
// ofertas pendientes del mismo equipo. Al aceptar o rechazar una se cierran las
// otras de la misma persona y equipo; canjear un enlace (o invitar de nuevo)
// con una oferta pendiente de ese equipo no crea otra.
const FIRST = "20261212090000";
let w: World;
let t: Record<string, string>;
const acct = (n: number) => id(3300 + n);
const perm = (n: number) => id(2300 + n);
const mail = (n: number) => `d${n}@example.invalid`;

const asUser = async <T = Record<string, unknown>>(
  sub: string,
  sql: string,
) => {
  await w.db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${sub}',false)`,
  );
  try {
    return await w.db.query<T>(sql);
  } finally {
    await w.db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
};
const rpc = async <T = Record<string, unknown>>(sub: string, sql: string) =>
  (await asUser<{ r: T }>(sub, sql)).rows[0].r;

/** A registered account with a pending e-mail invitation (admin invites). */
async function invited(n: number, areas: [string, string][]) {
  await w.db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${acct(n)}','${mail(n)}',now());
     update public.profiles set first_name='Persona',last_name='D${n}',display_name='Persona D${n}' where user_id='${acct(n)}';
     insert into public.people(id,org_id,first_name,last_name) values('${perm(n)}','${org}','Persona','D${n}');`,
  );
  const lv = JSON.stringify(areas.map(([team, level]) => ({ team, level })));
  const req = (
    await w.as<{ r: string }>(
      U.admin,
      `select public.invite_person_access('${org}','${perm(n)}','${mail(n)}',null,'${lv}'::jsonb) r`,
    )
  ).rows[0].r;
  const claimed = (
    await w.as<{ r: { attemptId: string } }>(
      U.admin,
      `select public.claim_directory_invitation('${org}','${req}') r`,
    )
  ).rows[0].r;
  await w.as(
    U.admin,
    `select public.finish_directory_invitation('${org}','${req}','${claimed.attemptId}','${acct(n)}',true)`,
  );
  return req;
}
/** A second pending offer for the same person and team, from a one-use link. */
async function duplicateFromLink(
  n: number,
  team: string,
  level = "collaborator",
  by: number = U.admin,
) {
  const l = (
    await w.as<{ r: { token: string } }>(
      by === U.admin ? U.admin : by,
      `select public.create_member_link('${org}','${team}') r`,
    )
  ).rows[0].r;
  await w.db.exec(
    `insert into public.invitation_team_offers(org_id,link_id,person_id,user_id,team_id,level,expires_at,created_by)
     select '${org}', ml.id, '${perm(n)}', '${acct(n)}', '${team}', '${level}', now()+interval '30 days', '${id(by)}'
       from public.member_invite_links ml where ml.token_hash = encode(sha256(convert_to('${l.token}','utf8')),'hex')`,
  );
  return l.token;
}
const count = async (user: number, kind: string) =>
  Number(
    (
      await w.db.query<{ n: number }>(
        `select count(*)::int n from public.assignment_notifications where user_id='${id(user)}' and kind='${kind}'`,
      )
    ).rows[0].n,
  );
/** Notices of a kind for a user about one invited person («Persona D<n>»). */
const notices = async (user: number, kind: string, about: number) =>
  (
    await w.db.query<{ payload_json: Record<string, string> }>(
      `select payload_json from public.assignment_notifications
        where user_id='${id(user)}' and kind='${kind}' and payload_json->>'person'='Persona D${about}' order by created_at, id`,
    )
  ).rows.map((r) => r.payload_json);
const linkToken = async (team: string, by: number = U.admin) =>
  (
    await w.as<{ r: { token: string } }>(
      by,
      `select public.create_member_link('${org}','${team}') r`,
    )
  ).rows[0].r.token;
const offers = async (n: number) =>
  (
    await w.db.query<{
      id: string;
      team_id: string;
      status: string;
      link_id: string | null;
    }>(
      `select id, team_id, status, link_id from public.invitation_team_offers where user_id='${acct(n)}' order by created_at, id`,
    )
  ).rows;
const respond = (n: number, offer: string, accept: boolean) =>
  rpc<{ ok: boolean; reason?: string }>(
    acct(n),
    `select public.respond_invitation_offer('${offer}',${accept}) r`,
  );

beforeAll(async () => {
  w = await World.create(0, FIRST);
  t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.applyFrom(FIRST);
});
afterAll(async () => await w.db.close());

describe("offer dedupe (F1-18)", () => {
  it("accepting one offer closes the other pending ones of the same person and team, and leaves other teams alone", async () => {
    await invited(1, [
      [t.music, "collaborator"],
      [t.sound, "collaborator"],
    ]);
    await duplicateFromLink(1, t.music);
    const before = await offers(1);
    expect(before).toHaveLength(3);
    const mine = before.find(
      (o) => o.team_id === t.music && o.link_id === null,
    )!;
    expect(await respond(1, mine.id, true)).toMatchObject({ ok: true });
    const after = Object.fromEntries((await offers(1)).map((o) => [o.id, o]));
    expect(after[mine.id].status).toBe("accepted");
    const dup = before.find((o) => o.link_id !== null)!;
    expect(after[dup.id].status).toBe("cancelled");
    const sound = before.find((o) => o.team_id === t.sound)!;
    expect(after[sound.id].status).toBe("pending");
    // The closed offer no longer shows in «my offers».
    const mineNow = await rpc<{ team_id: string }[]>(
      acct(1),
      "select coalesce(jsonb_agg(to_jsonb(o)),'[]'::jsonb) r from public.my_invitation_offers() o",
    );
    expect(mineNow.map((o) => o.team_id)).toEqual([t.sound]);
  });

  it("rejecting one offer rejects the other pending ones of that team, and not another person's", async () => {
    await invited(2, [[t.music, "collaborator"]]);
    await invited(3, [[t.music, "collaborator"]]);
    await duplicateFromLink(2, t.music);
    const before = await offers(2);
    expect(await respond(2, before[0].id, false)).toMatchObject({ ok: true });
    const after = await offers(2);
    expect(after.map((o) => o.status)).toEqual(["rejected", "rejected"]);
    // The history reads «rejected» (shown «Rechazada»), never «accepted».
    const roles = await w.db.query(
      `select 1 from public.area_roles where user_id='${acct(2)}'`,
    );
    expect(roles.rows).toHaveLength(0);
    expect((await offers(3)).map((o) => o.status)).toEqual(["pending"]);
  });

  it("a closed offer cannot be answered afterwards", async () => {
    await invited(4, [[t.music, "collaborator"]]);
    await duplicateFromLink(4, t.music);
    const [first, second] = await offers(4);
    await respond(4, first.id, true);
    expect(await respond(4, second.id, true)).toMatchObject({
      ok: false,
      reason: "cancelled",
    });
  });

  it("redeeming a link when the person already has a pending offer of that team creates nothing and keeps the link usable", async () => {
    await invited(5, [[t.music, "collaborator"]]);
    const l = (
      await w.as<{ r: { token: string } }>(
        U.admin,
        `select public.create_member_link('${org}','${t.music}') r`,
      )
    ).rows[0].r;
    const out = await rpc<{ joined: boolean; reason?: string }>(
      acct(5),
      `select public.redeem_member_link('${l.token}') r`,
    );
    expect(out).toMatchObject({ joined: false, reason: "offer_pending" });
    expect(await offers(5)).toHaveLength(1);
    const link = await w.db.query<{ redeemed_at: string | null }>(
      `select redeemed_at from public.member_invite_links where token_hash = encode(sha256(convert_to('${l.token}','utf8')),'hex')`,
    );
    expect(link.rows[0].redeemed_at).toBeNull();
  });

  it("a second invitation for a team with a pending offer makes no second offer", async () => {
    const first = await invited(6, [[t.music, "collaborator"]]);
    expect(first).toBeTruthy();
    // The unique key is (org, person): another person row for the same account.
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${perm(66)}','${org}','Persona','D66')`,
    );
    const second = (
      await w.db.query<{ id: string }>(
        `insert into public.directory_access_requests(org_id,person_id,email,area_levels,created_by,status,user_id,invited_at,expires_at)
         values('${org}','${perm(66)}','${mail(6)}','[{"team":"${t.music}","level":"collaborator"}]'::jsonb,'${id(U.admin)}','pending','${acct(6)}',now(),now()+interval '30 days') returning id`,
      )
    ).rows[0].id;
    const n = (
      await w.db.query<{ n: number }>(
        `select private.create_offers_for_request('${second}') n`,
      )
    ).rows[0].n;
    expect(n).toBe(0);
    expect(await offers(6)).toHaveLength(1);
  });

  it("an expired pending offer does not block a link", async () => {
    await invited(8, [[t.music, "collaborator"]]);
    await w.db.exec(
      `update public.invitation_team_offers set expires_at = now() - interval '1 day' where user_id='${acct(8)}'`,
    );
    const l = (
      await w.as<{ r: { token: string } }>(
        U.admin,
        `select public.create_member_link('${org}','${t.music}') r`,
      )
    ).rows[0].r;
    const out = await rpc<{ joined: boolean }>(
      acct(8),
      `select public.redeem_member_link('${l.token}') r`,
    );
    expect(out.joined).toBe(true);
  });

  it("accepting leaves another person's offers of the same team alone", async () => {
    await invited(9, [[t.music, "collaborator"]]);
    await invited(10, [[t.music, "collaborator"]]);
    const [mine] = await offers(9);
    await respond(9, mine.id, true);
    expect((await offers(10)).map((o) => o.status)).toEqual(["pending"]);
  });

  it("the new reminder overload stays private and the rewritten functions keep security definer and an empty search_path", async () => {
    const proc = await w.db.query<{
      name: string;
      definer: boolean;
      cfg: string[] | null;
    }>(
      `select p.proname||'('||pg_get_function_identity_arguments(p.oid)||')' as name, p.prosecdef as definer, p.proconfig as cfg
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where p.proname in ('respond_invitation_offer','redeem_member_link','create_offers_for_request','send_assignment_reminders')
          and n.nspname in ('public','private')`,
    );
    expect(proc.rows.length).toBeGreaterThanOrEqual(5);
    for (const r of proc.rows) {
      expect(r.definer, r.name).toBe(true);
      expect(r.cfg, r.name).toContain('search_path=""');
    }
    for (const role of ["anon", "authenticated"])
      expect(
        (
          await w.db.query<{ ok: boolean }>(
            `select has_function_privilege('${role}','private.send_assignment_reminders(timestamptz)','execute') ok`,
          )
        ).rows[0].ok,
        role,
      ).toBe(false);
  });

  it("answering still belongs to the invited account only", async () => {
    await invited(7, [[t.music, "collaborator"]]);
    const [o] = await offers(7);
    await expect(
      asUser(acct(5), `select public.respond_invitation_offer('${o.id}',true)`),
    ).rejects.toThrow(/Forbidden/);
  });
});

describe("offer dedupe: team and level rules (owner decision 20/11/2026)", () => {
  it("answering an offer of one team leaves the pending offer of another team alone, in both directions", async () => {
    await invited(11, [
      [t.music, "collaborator"],
      [t.sound, "collaborator"],
    ]);
    const all = await offers(11);
    const m = all.find((o) => o.team_id === t.music)!;
    const s = all.find((o) => o.team_id === t.sound)!;
    await respond(11, m.id, false);
    let now = Object.fromEntries((await offers(11)).map((o) => [o.id, o]));
    expect(now[m.id].status).toBe("rejected");
    expect(now[s.id].status).toBe("pending");
    await respond(11, s.id, true);
    now = Object.fromEntries((await offers(11)).map((o) => [o.id, o]));
    expect(now[s.id].status).toBe("accepted");
    expect(now[m.id].status).toBe("rejected");
  });

  it("an offer of the same team but another level is not closed by answering", async () => {
    await invited(12, [[t.music, "collaborator"]]);
    await duplicateFromLink(12, t.music, "responsible");
    const all = await offers(12);
    expect(all).toHaveLength(2);
    const lvl = (
      await w.db.query<{ id: string; level: string }>(
        `select id, level from public.invitation_team_offers where user_id='${acct(12)}'`,
      )
    ).rows;
    const collab = lvl.find((o) => o.level === "collaborator")!;
    const resp = lvl.find((o) => o.level === "responsible")!;
    await respond(12, collab.id, true);
    const now = Object.fromEntries((await offers(12)).map((o) => [o.id, o]));
    expect(now[collab.id].status).toBe("accepted");
    expect(now[resp.id].status).toBe("pending");
  });

  it("rejecting one level leaves the other level pending, and the same level is still closed", async () => {
    await invited(13, [[t.music, "collaborator"]]);
    await duplicateFromLink(13, t.music, "responsible");
    await duplicateFromLink(13, t.music, "collaborator");
    // Offers made within the same millisecond tie on created_at, so they are
    // told apart by level, never by position.
    const rows = (
      await w.db.query<{ id: string; level: string; status: string }>(
        `select id, level, status from public.invitation_team_offers where user_id='${acct(13)}'`,
      )
    ).rows;
    expect(rows).toHaveLength(3);
    const collaborators = rows.filter((o) => o.level === "collaborator");
    const responsible = rows.filter((o) => o.level === "responsible");
    expect(collaborators).toHaveLength(2);
    expect(responsible).toHaveLength(1);
    await respond(13, collaborators[0].id, false);
    const now = Object.fromEntries(
      (
        await w.db.query<{ id: string; status: string }>(
          `select id, status from public.invitation_team_offers where user_id='${acct(13)}'`,
        )
      ).rows.map((o) => [o.id, o.status]),
    );
    expect(now[collaborators[0].id]).toBe("rejected");
    expect(now[responsible[0].id]).toBe("pending"); // another level
    expect(now[collaborators[1].id]).toBe("rejected"); // a real duplicate
  });

  it("a link can be redeemed while the person has a pending offer of that team at another level", async () => {
    await invited(14, [[t.music, "responsible"]]);
    const token = await linkToken(t.music);
    const out = await rpc<{ joined: boolean; reason?: string }>(
      acct(14),
      `select public.redeem_member_link('${token}') r`,
    );
    expect(out).toMatchObject({ joined: true });
    expect(await offers(14)).toHaveLength(2);
  });

  it("a second request with another level for the same team does make an offer; the same level does not", async () => {
    await invited(15, [[t.music, "collaborator"]]);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${perm(65)}','${org}','Persona','D65'),('${perm(63)}','${org}','Persona','D63')`,
    );
    const make = async (level: string, person: string) => {
      const req = (
        await w.db.query<{ id: string }>(
          `insert into public.directory_access_requests(org_id,person_id,email,area_levels,created_by,status,user_id,invited_at,expires_at)
           values('${org}','${person}','${mail(15)}','[{"team":"${t.music}","level":"${level}"}]'::jsonb,'${id(U.admin)}','pending','${acct(15)}',now(),now()+interval '30 days') returning id`,
        )
      ).rows[0].id;
      return (
        await w.db.query<{ n: number }>(
          `select private.create_offers_for_request('${req}') n`,
        )
      ).rows[0].n;
    };
    expect(await make("collaborator", perm(65))).toBe(0);
    expect(await make("responsible", perm(63))).toBe(1);
  });
});

describe("offer dedupe: who invited is told (owner decision 20/11/2026)", () => {
  it("the creator of a duplicate closed by an acceptance hears it, once, without leaking more than the history shows", async () => {
    await invited(16, [[t.music, "collaborator"]]);
    await duplicateFromLink(16, t.music, "collaborator", U.musicResp);
    await duplicateFromLink(16, t.music, "collaborator", U.musicResp);
    const mine = (await offers(16)).find((o) => o.link_id === null)!;
    const adminBefore = await count(U.admin, "invitation_accepted");
    await respond(16, mine.id, true);
    // The creator of the answered offer (admin) gets the usual answer notice,
    // and no «duplicate» one.
    expect(await count(U.admin, "invitation_accepted")).toBe(adminBefore + 1);
    expect(await notices(U.admin, "invitation_superseded", 16)).toHaveLength(0);
    // The other creator gets one notice for its two closed offers.
    const got = await notices(U.musicResp, "invitation_superseded", 16);
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({
      person: "Persona D16",
      team: expect.any(String),
      outcome: "closed",
    });
    expect(Object.keys(got[0]).sort()).toEqual(
      ["date", "outcome", "person", "team", "title"].sort(),
    );
    // The person who answered is never notified about their own answer.
    expect(await notices(16, "invitation_superseded", 16)).toHaveLength(0);
  });

  it("a duplicate closed by a rejection says so", async () => {
    await invited(17, [[t.music, "collaborator"]]);
    await duplicateFromLink(17, t.music, "collaborator", U.musicResp);
    const mine = (await offers(17)).find((o) => o.link_id === null)!;
    const adminBefore = await count(U.admin, "invitation_rejected");
    await respond(17, mine.id, false);
    const got = await notices(U.musicResp, "invitation_superseded", 17);
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ outcome: "rejected" });
    expect(await count(U.admin, "invitation_rejected")).toBe(adminBefore + 1);
  });

  it("another team's or another level's offers produce no notice", async () => {
    await invited(18, [
      [t.music, "collaborator"],
      [t.sound, "collaborator"],
    ]);
    await duplicateFromLink(18, t.music, "responsible", U.musicResp);
    const mine = (await offers(18)).find(
      (o) => o.team_id === t.music && o.link_id === null,
    )!;
    await respond(18, mine.id, true);
    expect(await notices(U.musicResp, "invitation_superseded", 18)).toEqual([]);
  });
});

describe("offer dedupe: access and history", () => {
  it("the duplicate-closing helper is private and the new notice is read only by its recipient", async () => {
    for (const role of ["anon", "authenticated"])
      expect(
        (
          await w.db.query<{ ok: boolean }>(
            `select has_function_privilege('${role}','private.close_duplicate_offers(uuid,boolean)','execute') ok`,
          )
        ).rows[0].ok,
        role,
      ).toBe(false);
    await expect(
      w.as(U.admin, `select private.close_duplicate_offers('${id(1)}', true)`),
    ).rejects.toThrow(/permission denied/);
    // Third party: sees none of the superseded notices (they belong to musicResp).
    const mine = (
      await w.as<{ n: number }>(
        U.musicResp,
        "select count(*)::int n from public.assignment_notifications where kind = 'invitation_superseded'",
      )
    ).rows[0].n;
    expect(mine).toBeGreaterThan(0);
    for (const u of [U.plain, U.soundResp])
      expect(
        (
          await w.as<{ n: number }>(
            u,
            "select count(*)::int n from public.assignment_notifications where kind = 'invitation_superseded'",
          )
        ).rows[0].n,
      ).toBe(0);
  });

  it("anon can neither answer an offer nor redeem a link", async () => {
    await invited(19, [[t.music, "collaborator"]]);
    const [o] = await offers(19);
    await expect(
      w.as(null, `select public.respond_invitation_offer('${o.id}',true)`),
    ).rejects.toThrow(/permission denied/);
    const token = await linkToken(t.sound);
    await expect(
      w.as(null, `select public.redeem_member_link('${token}')`),
    ).rejects.toThrow(/permission denied/);
    expect((await offers(19))[0].status).toBe("pending");
  });

  it("another account answering an offer is refused and leaves it intact", async () => {
    await invited(20, [[t.music, "collaborator"]]);
    await invited(21, [[t.music, "collaborator"]]);
    const [mine] = await offers(20);
    await expect(
      asUser(
        acct(21),
        `select public.respond_invitation_offer('${mine.id}',false)`,
      ),
    ).rejects.toThrow(/Forbidden/);
    const row = (
      await w.db.query<{ status: string; responded_by: string | null }>(
        `select status, responded_by from public.invitation_team_offers where id='${mine.id}'`,
      )
    ).rows[0];
    expect(row).toEqual({ status: "pending", responded_by: null });
    expect((await offers(21)).map((o) => o.status)).toEqual(["pending"]);
  });

  it("redeeming a link works when another person of the same team has a pending offer", async () => {
    await invited(22, [[t.music, "collaborator"]]);
    await w.db.exec(
      `insert into auth.users(id,email,email_confirmed_at) values('${acct(23)}','${mail(23)}',now());
       update public.profiles set first_name='Persona',last_name='D23',display_name='Persona D23' where user_id='${acct(23)}'`,
    );
    const token = await linkToken(t.music);
    const out = await rpc<{ joined: boolean }>(
      acct(23),
      `select public.redeem_member_link('${token}') r`,
    );
    expect(out.joined).toBe(true);
    expect((await offers(22)).map((o) => o.status)).toEqual(["pending"]);
    expect((await offers(23)).map((o) => o.status)).toEqual(["pending"]);
  });

  it("invitation_history after the cascade: the inviter sees only theirs, a stranger nothing, admin everything", async () => {
    const adminReq = await invited(24, [[t.music, "collaborator"]]);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${perm(64)}','${org}','Persona','D64')`,
    );
    const otherReq = (
      await w.db.query<{ id: string }>(
        `insert into public.directory_access_requests(org_id,person_id,email,area_levels,created_by,status,user_id,invited_at,expires_at)
         values('${org}','${perm(64)}','${mail(24)}','[{"team":"${t.music}","level":"collaborator"}]'::jsonb,'${id(U.musicResp)}','pending','${acct(24)}',now(),now()+interval '30 days') returning id`,
      )
    ).rows[0].id;
    await w.db.exec(
      `insert into public.invitation_team_offers(org_id,request_id,person_id,user_id,team_id,level,expires_at,created_by)
       values('${org}','${otherReq}','${perm(64)}','${acct(24)}','${t.music}','collaborator',now()+interval '30 days','${id(U.musicResp)}')`,
    );
    const mine = (await offers(24)).find((o) => o.id)!;
    const first = (
      await w.db.query<{ id: string }>(
        `select id from public.invitation_team_offers where request_id='${adminReq}'`,
      )
    ).rows[0];
    await respond(24, first.id, true);
    type H = { request_id: string; offer_status: string | null };
    const hist = (n: number | null) =>
      w.as<H>(n, `select * from public.invitation_history('${org}')`);
    const resp = (await hist(U.musicResp)).rows.filter(
      (r) => r.request_id === otherReq || r.request_id === adminReq,
    );
    expect(resp.map((r) => r.request_id)).toEqual([otherReq]);
    expect(resp[0].offer_status).toBe("cancelled");
    expect(mine).toBeTruthy();
    const stranger = await hist(U.plain);
    expect(stranger.rows).toHaveLength(0);
    const adm = (await hist(U.admin)).rows.filter((r) =>
      [adminReq, otherReq].includes(r.request_id),
    );
    expect(adm.map((r) => r.offer_status).sort()).toEqual([
      "accepted",
      "cancelled",
    ]);
    await expect(hist(null)).rejects.toThrow(/permission denied/);
  });
});
