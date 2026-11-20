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
async function duplicateFromLink(n: number, team: string) {
  const l = (
    await w.as<{ r: { token: string } }>(
      U.admin,
      `select public.create_member_link('${org}','${team}') r`,
    )
  ).rows[0].r;
  await w.db.exec(
    `insert into public.invitation_team_offers(org_id,link_id,person_id,user_id,team_id,level,expires_at,created_by)
     select '${org}', ml.id, '${perm(n)}', '${acct(n)}', '${team}', 'collaborator', now()+interval '30 days', '${id(U.admin)}'
       from public.member_invite_links ml where ml.token_hash = encode(sha256(convert_to('${l.token}','utf8')),'hex')`,
  );
  return l.token;
}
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
