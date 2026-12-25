import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// DECISIONS 24/12/2026 · «Enlace para esta persona»: a one-use link (or QR)
// tied to one directory record without an account. Whoever redeems it is linked
// to that record, never matched by name. Fictitious data on PGlite.
let w: World;
let t: Record<string, string>;
let seq = 700;

type Created = { id: string; token: string; level: string; expiresAt: string };
type Joined = { joined: boolean; reason?: string; offer?: boolean };
type Peeked = { state: string; person?: string; team?: string; level?: string };
type Target = { person: string; team: string };

const one = async <T>(by: number | null, sql: string) =>
  (await w.as<{ r: T }>(by, `select ${sql} r`)).rows[0].r;
const create = (
  by: number | null,
  person: string,
  team: string,
  purpose = "link",
) =>
  one<Created>(
    by,
    `public.create_person_link('${org}','${person}','${team}','${purpose}')`,
  );
const redeem = (by: number, token: string) =>
  one<Joined>(by, `public.redeem_person_link('${token}')`);
const redeemGeneral = (by: number, token: string) =>
  one<Joined>(by, `public.redeem_member_link('${token}')`);
const peek = (by: number, token: string) =>
  one<Peeked>(by, `public.peek_member_link('${token}')`);
const targets = async (by: number | null, ...people: string[]) =>
  (
    await one<Target[]>(
      by,
      `public.person_link_targets('${org}','{${people.join(",")}}'::uuid[])`,
    )
  ).map(({ person, team }) => ({ person, team }));
const fail = (p: Promise<unknown>) =>
  p.then(
    () => "ALLOWED",
    (e: Error) => e.message,
  );
const rows = async <T>(sql: string) => (await w.db.query<T>(sql)).rows;

/** A directory record with no account, on the given team lists. */
async function person(teams: string[], inOrg = org, first = "Juan") {
  const person = id(++seq);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${person}','${inOrg}','${first}','Prueba');`,
  );
  for (const team of teams)
    await w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${inOrg}','${team}','${person}');`,
    );
  return person;
}
/** A brand-new account with a verified email and no record of its own. */
async function account(email?: string) {
  const n = ++seq;
  await w.db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${id(n)}','${email ?? `cuenta${n}@example.invalid`}',now());`,
  );
  return n;
}
const linkedTo = async (n: number) =>
  (
    await rows<{ person_id: string | null }>(
      `select person_id from public.profiles where user_id='${id(n)}'`,
    )
  )[0].person_id;
const spent = async (link: string) =>
  (
    await rows<{ spent: boolean }>(
      `select redeemed_at is not null spent from public.member_invite_links where id='${link}'`,
    )
  )[0].spent;
/** The link still works and nothing was written for that account. */
async function refused(
  by: number,
  link: Created,
  reason: string,
  stays: string | null = null,
) {
  expect(await redeem(by, link.token)).toEqual({ joined: false, reason });
  expect(await spent(link.id)).toBe(false);
  expect(await linkedTo(by)).toBe(stays);
  expect(
    await rows(
      `select 1 from public.invitation_team_offers where user_id='${id(by)}'`,
    ),
  ).toEqual([]);
}

beforeAll(async () => {
  w = await World.create();
  t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.pastor, "consulta");
}, 120_000);
afterAll(async () => await w?.db.close());

describe("quien entra queda vinculado a esa ficha", () => {
  it("con sus puestos, como Integrante, y el enlace se gasta una sola vez", async () => {
    const juan = await person([t.music, t.sound]);
    await w.db.exec(
      `insert into public.roles(id,org_id,team_id,name) values('${id(++seq)}','${org}','${t.music}','Batería de prueba');
       insert into public.team_member_roles(org_id,team_id,person_id,role_id)
       values('${org}','${t.music}','${juan}','${id(seq)}');`,
    );
    const positions = () =>
      rows(
        `select m.team_id, r.role_id from public.team_memberships m
           left join public.team_member_roles r on r.team_id=m.team_id and r.person_id=m.person_id
          where m.person_id='${juan}' order by 1,2`,
      );
    const before = await positions();
    const link = await create(U.admin, juan, t.music);
    expect(link.level).toBe("collaborator");
    const n = await account();

    expect(await redeem(n, link.token)).toMatchObject({
      joined: true,
      offer: true,
    });
    expect(await linkedTo(n)).toBe(juan);
    const offer = await rows<{ id: string; level: string; team_id: string }>(
      `select id,level,team_id from public.invitation_team_offers where user_id='${id(n)}'`,
    );
    expect(offer).toEqual([
      expect.objectContaining({ level: "collaborator", team_id: t.music }),
    ]);
    await w.as(
      n,
      `select public.respond_invitation_offer('${offer[0].id}',true)`,
    );

    expect(await positions()).toEqual(before);
    expect(
      await rows(
        `select team_id,level from public.area_roles where user_id='${id(n)}'`,
      ),
    ).toEqual([{ team_id: t.music, level: "collaborator" }]);
    expect(
      await rows(
        `select role from public.special_roles where user_id='${id(n)}'`,
      ),
    ).toEqual([]);
    expect(await redeem(await account(), link.token)).toEqual({
      joined: false,
      reason: "used",
    });
  });

  it("nunca por nombre: hay otra ficha igual y entra en la del enlace", async () => {
    const first = await person([t.music]);
    const second = await person([t.music]);
    const link = await create(U.admin, second, t.music);
    const n = await account();
    await w.db.exec(
      `update public.profiles set first_name='Juan',last_name='Prueba' where user_id='${id(n)}'`,
    );
    await redeem(n, link.token);
    expect(await linkedTo(n)).toBe(second);
    expect(
      await rows(`select 1 from public.profiles where person_id='${first}'`),
    ).toEqual([]);
  });

  it("dos enlaces de la misma ficha: gana una sola cuenta", async () => {
    const juan = await person([t.music]);
    const a = await create(U.admin, juan, t.music);
    const b = await create(U.admin, juan, t.music);
    expect(await redeem(await account(), a.token)).toMatchObject({
      joined: true,
    });
    await refused(await account(), b, "person_taken");
  });

  it("muestra el nombre antes de confirmar, y deja de mostrarlo si la ficha ya tiene cuenta", async () => {
    const juan = await person([t.music]);
    const a = await create(U.admin, juan, t.music);
    const b = await create(U.admin, juan, t.music);
    const n = await account();
    expect(await peek(n, a.token)).toMatchObject({
      state: "pending",
      person: "Juan Prueba",
      level: "collaborator",
    });
    await redeem(n, a.token);
    expect(await peek(await account(), b.token)).toEqual({
      state: "person_taken",
    });
  });
});

describe("quién puede crearlo", () => {
  it("un Responsable, solo si la persona está únicamente en su equipo", async () => {
    const only = await person([t.music]);
    const both = await person([t.music, t.sound]);
    const none = await person([]);
    const elsewhere = await person([t.sound]);
    expect((await create(U.musicResp, only, t.music)).token).toHaveLength(64);
    for (const [who, team] of [
      [both, t.music],
      [none, t.music],
      [elsewhere, t.music],
      [elsewhere, t.sound],
    ])
      expect(await fail(create(U.musicResp, who, team))).toMatch(/Forbidden/);
    expect(await targets(U.musicResp, only, both, none, elsewhere)).toEqual([
      { person: only, team: t.music },
    ]);
  });

  it("Admin puede con cualquiera: sus equipos, o todos si no está en ninguno", async () => {
    const both = await person([t.music, t.sound]);
    const none = await person([]);
    expect(await targets(U.admin, both)).toEqual(
      expect.arrayContaining([
        { person: both, team: t.music },
        { person: both, team: t.sound },
      ]),
    );
    expect(await targets(U.admin, both)).toHaveLength(2);
    expect((await targets(U.admin, none)).length).toBeGreaterThan(2);
  });

  it("nadie más: Integrante, Pastor, sin rol, otra organización ni sin sesión", async () => {
    const juan = await person([t.music]);
    for (const by of [U.musicCollab, U.pastor, U.plain, U.foreignAdmin]) {
      expect(await fail(create(by, juan, t.music))).toMatch(/Forbidden/);
      expect(await targets(by, juan)).toEqual([]);
    }
    expect(await fail(create(null, juan, t.music))).not.toBe("ALLOWED");
  });

  it("ni para una ficha de otra organización, desactivada o con cuenta", async () => {
    const foreign = await person([], otherOrg);
    expect(await fail(create(U.admin, foreign, t.music))).toMatch(/Forbidden/);
    const off = await person([t.music]);
    await w.db.exec(`update public.people set active=false where id='${off}'`);
    expect(await fail(create(U.admin, off, t.music))).not.toBe("ALLOWED");
    const taken = await person([t.music]);
    await redeem(
      await account(),
      (await create(U.admin, taken, t.music)).token,
    );
    expect(await fail(create(U.admin, taken, t.music))).not.toBe("ALLOWED");
    expect(await targets(U.admin, foreign, off, taken)).toEqual([]);
  });
});

/** An email invitation of that record, already sent and not answered. */
async function invite(person: string, team: string) {
  await w.as(
    U.admin,
    `select public.invite_person_access('${org}','${person}','i${++seq}@example.invalid',null,
       '[{"team":"${team}","level":"collaborator"}]'::jsonb)`,
  );
  await w.db.exec(
    `update public.directory_access_requests set status='pending', expires_at=now()+interval '7 days'
      where person_id='${person}'`,
  );
}

describe("una ficha con invitación por correo en curso está reservada", () => {
  it("no se ofrece ni se crea, y un enlace anterior no la toma", async () => {
    const juan = await person([t.music]);
    const before = await create(U.admin, juan, t.music);
    await invite(juan, t.music);
    expect(await targets(U.admin, juan)).toEqual([]);
    expect(await fail(create(U.admin, juan, t.music))).not.toBe("ALLOWED");
    const n = await account();
    expect(await peek(n, before.token)).toEqual({ state: "person_invited" });
    await refused(n, before, "person_invited");
  });
});

describe("la vista previa no muestra el nombre si el canje se va a rechazar", () => {
  it("la persona se sumó a otro equipo", async () => {
    const juan = await person([t.music]);
    const link = await create(U.musicResp, juan, t.music);
    await w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${t.sound}','${juan}')`,
    );
    expect(await peek(await account(), link.token)).toEqual({
      state: "person_scope",
    });
  });
});

describe("quién puede leer o llamar", () => {
  it("la fila con el nombre la ve solo quien maneja los enlaces del equipo", async () => {
    const juan = await person([t.music]);
    await create(U.admin, juan, t.music);
    const sql = `select id from public.member_invite_links where person_id='${juan}'`;
    for (const by of [U.musicCollab, U.plain, U.foreignAdmin])
      expect((await w.as(by, sql)).rows).toEqual([]);
    expect(await fail(w.as(null, sql))).not.toBe("ALLOWED");
  });

  it("sin sesión no se llama a ninguna de las funciones", async () => {
    for (const call of [
      `public.redeem_person_link('${"a".repeat(64)}')`,
      `public.peek_member_link('${"a".repeat(64)}')`,
      `public.person_link_targets('${org}','{${id(1)}}'::uuid[])`,
    ])
      expect(await fail(one(null, call))).toMatch(/permission denied/);
  });
});

describe("el canje vuelve a comprobar y no gasta el enlace al rechazar", () => {
  it("la persona se sumó a otro equipo en el medio (enlace de un Responsable)", async () => {
    const juan = await person([t.music]);
    const link = await create(U.musicResp, juan, t.music);
    await w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${t.sound}','${juan}')`,
    );
    await refused(await account(), link, "person_scope");
  });

  it("quien lo creó ya no puede invitar", async () => {
    await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
    const juan = await person([t.sound]);
    const link = await create(U.soundResp, juan, t.sound);
    await w.save(U.soundResp, null, []);
    await refused(await account(), link, "inviter_revoked");
  });

  it("la ficha se desactivó", async () => {
    const juan = await person([t.music]);
    const link = await create(U.admin, juan, t.music);
    await w.db.exec(`update public.people set active=false where id='${juan}'`);
    await refused(await account(), link, "person_inactive");
  });

  it("la cuenta que entra ya está vinculada a una ficha", async () => {
    const mine = await person([t.music]);
    const n = await account();
    await redeem(n, (await create(U.admin, mine, t.music)).token);
    const other = await create(U.admin, await person([t.music]), t.music);
    expect(await redeem(n, other.token)).toEqual({
      joined: false,
      reason: "account_linked",
    });
    expect(await spent(other.id)).toBe(false);
    expect(await linkedTo(n)).toBe(mine);
  });

  it("su correo verificado es de otra ficha", async () => {
    const hers = await person([t.sound], org, "Ana");
    await w.db.exec(
      `insert into public.person_contacts(org_id,person_id,email) values('${org}','${hers}','ana.prueba@example.invalid')`,
    );
    const link = await create(U.admin, await person([t.music]), t.music);
    await refused(
      await account("Ana.Prueba@example.invalid"),
      link,
      "email_other_person",
    );
  });

  it("anulado o vencido", async () => {
    const juan = await person([t.music]);
    const cancelled = await create(U.musicResp, juan, t.music);
    await w.as(
      U.musicResp,
      `select public.cancel_member_link('${org}','${cancelled.id}')`,
    );
    await refused(await account(), cancelled, "cancelled");
    const expired = await create(U.admin, juan, t.music);
    await w.db.exec(
      `update public.member_invite_links set expires_at=now()-interval '1 minute' where id='${expired.id}'`,
    );
    await refused(await account(), expired, "expired");
  });
});

/** The one offer left for that account. */
const offerOf = async (n: number) =>
  (
    await rows<{ id: string; status: string }>(
      `select id,status from public.invitation_team_offers where user_id='${id(n)}'`,
    )
  )[0];
/** An account that belongs to an organization and is then deleted there. */
async function deleteAccount(n: number, inOrg = org, by: number = U.admin) {
  await w.db.exec(
    `insert into public.memberships(org_id,user_id,status) values('${inOrg}','${id(n)}','approved')
       on conflict (org_id,user_id) do update set status='approved'`,
  );
  await w.as(
    by,
    `select public.delete_member_account('${inOrg}','${id(n)}',true)`,
  );
}

describe("la cuenta que no puede entrar", () => {
  it("suspendida", async () => {
    const n = await account();
    await w.db.exec(
      `insert into public.memberships(org_id,user_id,status) values('${org}','${id(n)}','suspended')`,
    );
    const link = await create(U.admin, await person([t.music]), t.music);
    await refused(n, link, "suspended");
  });

  it("eliminada: con o sin ficha anterior, y en esta u otra organización", async () => {
    const link = await create(U.admin, await person([t.music]), t.music);
    const bare = await account();
    await deleteAccount(bare);
    await refused(bare, link, "account_deleted");

    const mine = await person([t.music]);
    const had = await account();
    await redeem(had, (await create(U.admin, mine, t.music)).token);
    await deleteAccount(had);
    expect(await redeem(had, link.token)).toEqual({
      joined: false,
      reason: "account_deleted",
    });

    // Removed here, still a member of another organization.
    const here = await account();
    await w.db.exec(
      `insert into public.memberships(org_id,user_id,status) values('${otherOrg}','${id(here)}','approved')`,
    );
    await deleteAccount(here);
    await refused(here, link, "account_deleted");

    const elsewhere = await account();
    await deleteAccount(elsewhere, otherOrg, U.foreignAdmin);
    await refused(elsewhere, link, "account_deleted");
    expect(await spent(link.id)).toBe(false);
    expect(
      await rows(
        `select 1 from public.memberships where org_id='${org}' and user_id='${id(elsewhere)}'`,
      ),
    ).toEqual([]);
  });

  it("con el correo sin verificar", async () => {
    const n = await account();
    await w.db.exec(
      `update auth.users set email_confirmed_at=null where id='${id(n)}'`,
    );
    const link = await create(U.admin, await person([t.music]), t.music);
    await refused(n, link, "unverified");
  });

  it("con una oferta pendiente del mismo equipo", async () => {
    const link = await create(U.admin, await person([t.music]), t.music);
    const general = await one<Created>(
      U.admin,
      `public.create_member_link('${org}','${t.music}')`,
    );
    const n = await account();
    await w.db.exec(
      `insert into public.invitation_team_offers(org_id,link_id,person_id,user_id,team_id,level,expires_at,created_by)
       values('${org}','${general.id}','${await person([])}','${id(n)}','${t.music}','collaborator',now()+interval '1 day','${id(U.admin)}')`,
    );
    expect(await redeem(n, link.token)).toEqual({
      joined: false,
      reason: "offer_pending",
    });
    expect(await spent(link.id)).toBe(false);
    expect(await linkedTo(n)).toBeNull();
  });
});

describe("lo que cambia después de crear el enlace", () => {
  it("el equipo se archivó", async () => {
    const link = await create(U.admin, await person([t.music]), t.music);
    await w.db.exec(
      `update public.teams set active=false where id='${t.music}'`,
    );
    try {
      await refused(await account(), link, "invalid");
    } finally {
      await w.db.exec(
        `update public.teams set active=true where id='${t.music}'`,
      );
    }
  });

  it("quien lo creó dejó de ser Admin", async () => {
    await w.save(U.other, "admin");
    const link = await create(U.other, await person([t.music]), t.music);
    await w.save(U.other, null);
    await refused(await account(), link, "inviter_revoked");
  });

  it("perdió el permiso entre el canje y la aceptación: no entra al equipo", async () => {
    await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
    const juan = await person([t.sound]);
    const link = await create(U.soundResp, juan, t.sound);
    const n = await account();
    await redeem(n, link.token);
    await w.save(U.soundResp, null, []);
    const offer = await offerOf(n);
    expect(
      await one(n, `public.respond_invitation_offer('${offer.id}',true)`),
    ).toEqual({ ok: false, reason: "inviter_revoked" });
    expect(
      await rows(`select 1 from public.area_roles where user_id='${id(n)}'`),
    ).toEqual([]);
    expect((await offerOf(n)).status).toBe("pending");
  });
});

describe("el enlace general y el QR", () => {
  it("el canje general no toma un enlace de persona ni lo gasta", async () => {
    const link = await create(U.admin, await person([t.music]), t.music);
    const n = await account();
    await w.db.exec(
      `update public.profiles set first_name='Nueva' where user_id='${id(n)}'`,
    );
    expect(await redeemGeneral(n, link.token)).toEqual({
      joined: false,
      reason: "person_link",
    });
    expect(await spent(link.id)).toBe(false);
    expect(await linkedTo(n)).toBeNull();
  });

  it("y el canje de persona no toma un enlace general", async () => {
    const general = await one<Created>(
      U.musicResp,
      `public.create_member_link('${org}','${t.music}')`,
    );
    await refused(await account(), general, "invalid");
  });

  it("30 días el enlace, con el nombre como referencia; 10 minutos el QR, fuera de la lista", async () => {
    const juan = await person([t.music]);
    const link = await create(U.admin, juan, t.music);
    const qr = await create(U.admin, juan, t.music, "qr");
    const seen = await w.as(
      U.musicResp,
      `select id, reference, round(extract(epoch from expires_at-created_at)/86400)::int days
         from public.member_invite_links where person_id='${juan}'`,
    );
    expect(seen.rows).toEqual([
      { id: link.id, reference: "Juan Prueba", days: 30 },
    ]);
    expect(
      await rows(
        `select purpose, level, round(extract(epoch from expires_at-created_at)/60)::int minutes
           from public.member_invite_links where id='${qr.id}'`,
      ),
    ).toEqual([{ purpose: "qr", level: "collaborator", minutes: 10 }]);
    // A new QR replaces the previous one of the same person.
    await create(U.admin, juan, t.music, "qr");
    expect(
      await rows(
        `select 1 from public.member_invite_links where id='${qr.id}'`,
      ),
    ).toEqual([]);
  });

  it("borrar la ficha se lleva sus enlaces", async () => {
    const gone = await person([]);
    await create(U.admin, gone, t.music);
    await w.db.exec(`delete from public.people where id='${gone}'`);
    expect(
      await rows(
        `select 1 from public.member_invite_links where person_id='${gone}'`,
      ),
    ).toEqual([]);
  });
});
