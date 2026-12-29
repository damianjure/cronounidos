import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Plan 6.3 🔒 · QR para sumar a alguien en persona (DECISIONS 25/11/2026,
// sección «QR para sumar a alguien en persona»). Frases que se implementan:
//  * «el mismo enlace de un uso dibujado como código ... vence solo a los pocos
//    minutos (tope corto, a definir al construirlo, del orden de 10 minutos) y
//    sirve para una sola persona. El enlace que se copia para mandar por
//    mensaje sigue con su vencimiento de 30 días».
//  * «cada uno solo para roles por debajo del suyo. Un Responsable genera QR de
//    Integrante de su equipo. Administración puede generarlo para Integrante,
//    Responsable de equipo y Coordinador de reunión; nunca para Administración».
// Todo con datos ficticios sobre PGlite; la migración no se aplica a ninguna
// base real.
let w: World;
let t: Record<string, string>;

const QR_MINUTES = 10;
const LINK_DAYS = 30;

type Created = { id: string; token: string; level: string; expiresAt: string };
type Joined = { joined: boolean; reason?: string; offer?: boolean };
type Peeked = {
  state: string;
  team?: string;
  level?: string;
  areaKey?: string | null;
};

const newcomer = (n: number) => id(n);
/** A brand-new account: verified email, membership waiting for an answer. */
async function newAccount(n: number, status = "pending") {
  await w.db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${newcomer(n)}','nueva${n}@example.invalid',now());
     update public.profiles set first_name='Nueva',last_name='Persona ${n}',display_name='Nueva ${n}' where user_id='${newcomer(n)}';
     insert into public.memberships(org_id,user_id,status) values('${org}','${newcomer(n)}','${status}');`,
  );
}
const asUser = async <T>(n: number | null, sql: string) =>
  (await w.as<T>(n, sql)).rows[0];

const createQr = (by: number | null, team: string, level = "collaborator") =>
  asUser<{ r: Created }>(
    by,
    `select public.create_qr_link('${org}','${team}','${level}') r`,
  ).then((r) => r.r);
const createLink = (by: number | null, team: string) =>
  asUser<{ r: Created }>(
    by,
    `select public.create_member_link('${org}','${team}') r`,
  ).then((r) => r.r);
const redeem = (by: number | null, token: string) =>
  asUser<{ r: Joined }>(
    by,
    `select public.redeem_member_link('${token}') r`,
  ).then((r) => r.r);
const peek = (by: number | null, token: string) =>
  asUser<{ r: Peeked }>(
    by,
    `select public.peek_member_link('${token}') r`,
  ).then((r) => r.r);
const closeQr = (by: number | null, linkId: string) =>
  asUser<{ r: boolean }>(
    by,
    `select public.close_qr_link('${org}','${linkId}') r`,
  ).then((r) => r.r);
const options = (by: number | null, team: string) =>
  asUser<{ r: string[] }>(
    by,
    `select public.qr_invite_options('${org}','${team}') r`,
  ).then((r) => r.r);
const row = async (linkId: string) =>
  (
    await w.db.query<{
      minutes: number;
      days: number;
      level: string;
      purpose: string;
      redeemed: boolean;
      cancelled: boolean;
      hash_ok: boolean;
    }>(
      `select round(extract(epoch from expires_at-created_at)/60)::int minutes,
              round(extract(epoch from expires_at-created_at)/86400)::int days,
              level, purpose, redeemed_at is not null redeemed,
              cancelled_at is not null cancelled, token_hash ~ '^[0-9a-f]{64}$' hash_ok
         from public.member_invite_links where id='${linkId}'`,
    )
  ).rows[0];
const offers = async (n: number) =>
  (
    await w.db.query<{ team: string; level: string; status: string }>(
      `select case team_id when '${t.music}' then 'music' when '${t.program}' then 'program' else team_id::text end team,
              level, status
         from public.invitation_team_offers where user_id='${newcomer(n)}' order by 1`,
    )
  ).rows;
const rolesOf = async (n: number) =>
  (
    await w.db.query<{ k: string }>(
      `select (case team_id when '${t.music}' then 'music' when '${t.program}' then 'program' else team_id::text end)||':'||level k
         from public.area_roles where user_id='${newcomer(n)}' order by 1`,
    )
  ).rows.map((r) => r.k);
const memberState = async (n: number) =>
  (
    await w.db.query<{ status: string; approved: boolean }>(
      `select m.status, p.approved_at is not null approved from public.memberships m
         join public.profiles p on p.user_id = m.user_id
        where m.org_id='${org}' and m.user_id='${newcomer(n)}'`,
    )
  ).rows[0];
const fail = (p: Promise<unknown>) =>
  p.then(
    () => "ALLOWED",
    (e: Error) => e.message,
  );

beforeAll(async () => {
  w = await World.create();
  t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  for (const n of [14, 15, 16, 17, 18, 19, 20, 21, 22]) await newAccount(n);
});
afterAll(async () => await w.db.close());

describe("el QR es el mismo enlace de un uso, con tope de 10 minutos", () => {
  it("vence a los 10 minutos y guarda solo el hash del código", async () => {
    const qr = await createQr(U.musicResp, t.music);
    expect(qr.token).toHaveLength(64);
    const r = await row(qr.id);
    expect(r.minutes).toBe(QR_MINUTES);
    expect(r.purpose).toBe("qr");
    expect(r.level).toBe("collaborator");
    expect(r.hash_ok).toBe(true);
    // El código no se guarda en claro en ninguna columna.
    const plain = await w.db.query(
      `select 1 from public.member_invite_links where id='${qr.id}' and (token_hash = '${qr.token}' or reference = '${qr.token}')`,
    );
    expect(plain.rows).toHaveLength(0);
  });

  it("el enlace que se copia sigue venciendo a los 30 días", async () => {
    const link = await createLink(U.musicResp, t.music);
    expect((await row(link.id)).days).toBe(LINK_DAYS);
    expect((await row(link.id)).purpose).toBe("link");
  });

  it("sirve para una sola persona", async () => {
    const qr = await createQr(U.musicResp, t.music);
    expect(await peek(14, qr.token)).toMatchObject({
      state: "pending",
      team: expect.any(String),
    });
    expect((await redeem(14, qr.token)).joined).toBe(true);
    expect(await redeem(15, qr.token)).toEqual({
      joined: false,
      reason: "used",
    });
    expect((await row(qr.id)).redeemed).toBe(true);
  });

  it("vencido, el servidor lo rechaza igual que uno usado o desconocido, sin escribir nada", async () => {
    const qr = await createQr(U.musicResp, t.music);
    await w.db.exec(
      `update public.member_invite_links set expires_at = now() - interval '1 minute' where id='${qr.id}'`,
    );
    expect(await peek(16, qr.token)).toMatchObject({ state: "expired" });
    expect(await redeem(16, qr.token)).toEqual({
      joined: false,
      reason: "expired",
    });
    expect(await redeem(16, "f".repeat(64))).toEqual({
      joined: false,
      reason: "invalid",
    });
    const after = await row(qr.id);
    expect(after.redeemed).toBe(false);
    expect(after.cancelled).toBe(false);
    expect(await offers(16)).toHaveLength(0);
    expect(await memberState(16)).toMatchObject({ approved: false });
  });

  it("el tope se decide en el servidor: cambiar la fecha lo anula, no la pantalla", async () => {
    const qr = await createQr(U.musicResp, t.music);
    // Un minuto antes del tope todavía entra; después, no.
    await w.db.exec(
      `update public.member_invite_links set expires_at = now() + interval '1 minute' where id='${qr.id}'`,
    );
    expect((await peek(17, qr.token)).state).toBe("pending");
    await w.db.exec(
      `update public.member_invite_links set expires_at = now() - interval '1 second' where id='${qr.id}'`,
    );
    expect((await peek(17, qr.token)).state).toBe("expired");
  });
});

describe("al cerrar la pantalla el código se anula", () => {
  it("cerrarlo lo mata antes de los 10 minutos", async () => {
    const qr = await createQr(U.musicResp, t.music);
    expect(await closeQr(U.musicResp, qr.id)).toBe(true);
    expect(await peek(14, qr.token)).toMatchObject({ state: "cancelled" });
    expect(await redeem(14, qr.token)).toEqual({
      joined: false,
      reason: "cancelled",
    });
  });

  it("abrir de nuevo genera uno nuevo y el anterior deja de existir", async () => {
    const first = await createQr(U.musicResp, t.music);
    const second = await createQr(U.musicResp, t.music);
    expect(second.token).not.toBe(first.token);
    expect(await peek(14, first.token)).toMatchObject({ state: "invalid" });
    expect(await peek(14, second.token)).toMatchObject({ state: "pending" });
    const mine = await w.db.query(
      `select 1 from public.member_invite_links where org_id='${org}' and team_id='${t.music}' and created_by='${id(U.musicResp)}' and purpose='qr' and redeemed_at is null`,
    );
    expect(mine.rows).toHaveLength(1);
  });

  it("nadie más puede cerrar el QR de otra persona, y no toca los enlaces copiables", async () => {
    const qr = await createQr(U.musicResp, t.music);
    expect(await closeQr(U.soundResp, qr.id)).toBe(false);
    expect(await closeQr(U.musicCollab, qr.id)).toBe(false);
    expect(await peek(14, qr.token)).toMatchObject({ state: "pending" });
    const link = await createLink(U.musicResp, t.music);
    expect(await closeQr(U.musicResp, link.id)).toBe(false);
    expect(await peek(14, link.token)).toMatchObject({ state: "pending" });
  });

  it("un QR ya usado no se borra: queda el registro de quién entró", async () => {
    // Otra persona nueva: la 14 ya tiene una oferta pendiente de este equipo
    // (F1-18 la protección contra ofertas duplicadas), así que usaría esa.
    const qr = await createQr(U.musicResp, t.music);
    expect((await redeem(16, qr.token)).joined).toBe(true);
    expect(await closeQr(U.musicResp, qr.id)).toBe(false);
    expect((await row(qr.id)).redeemed).toBe(true);
  });
});

describe("quién genera un QR y con qué rol", () => {
  it("el Responsable genera Integrante de su equipo; nada de otros equipos", async () => {
    expect((await createQr(U.musicResp, t.music, "collaborator")).level).toBe(
      "collaborator",
    );
    expect(await fail(createQr(U.musicResp, t.sound, "collaborator"))).toMatch(
      /Forbidden/,
    );
    expect(
      await fail(createQr(U.musicResp, t.program, "collaborator")),
    ).toMatch(/Forbidden/);
  });

  it("el Coordinador genera Integrante de Coordinación; en un equipo con Responsable lo pide, y nunca roles altos", async () => {
    expect(
      await fail(createQr(U.programResp, t.music, "collaborator")),
    ).toMatch(/Forbidden/);
    expect(
      (await createQr(U.programResp, t.program, "collaborator")).level,
    ).toBe("collaborator");
    expect(await fail(createQr(U.programResp, t.music, "responsible"))).toMatch(
      /Forbidden/,
    );
  });

  it("Administración genera Integrante, Responsable de equipo y Coordinador de reunión", async () => {
    expect((await createQr(U.admin, t.music, "collaborator")).level).toBe(
      "collaborator",
    );
    expect((await createQr(U.admin, t.music, "responsible")).level).toBe(
      "responsible",
    );
    expect((await createQr(U.admin, t.program, "responsible")).level).toBe(
      "responsible",
    );
  });

  it("nunca un rol igual o mayor al propio: Administración no puede repartir Administración", async () => {
    for (const level of ["admin", "administrator", "owner", ""])
      expect(await fail(createQr(U.admin, t.music, level))).toMatch(
        /Invalid level/,
      );
    // Integrante y Pastor no generan ningún QR.
    for (const by of [U.musicCollab, U.programCollab, U.plain, U.pastor])
      expect(await fail(createQr(by, t.music, "collaborator"))).toMatch(
        /Forbidden/,
      );
  });

  it("otra iglesia y sin sesión quedan afuera", async () => {
    expect(await fail(createQr(U.foreignAdmin, t.music))).toMatch(/Forbidden/);
    expect(await fail(createQr(U.foreignResp, t.music))).toMatch(/Forbidden/);
    // anon no ejecuta ninguna función definer: ni siquiera llega al chequeo.
    expect(await fail(createQr(null, t.music))).toMatch(/permission denied/);
  });

  it("a quien no puede, un equipo inexistente le responde lo mismo que uno real", async () => {
    const missing = "97000000-0000-4000-8000-0000000000ff";
    expect(await fail(createQr(U.musicResp, missing))).toBe(
      await fail(createQr(U.musicResp, t.sound)),
    );
    expect(await fail(createQr(U.admin, missing))).toMatch(/Invalid team/);
  });

  it("las opciones que ve la pantalla son las que el servidor permite", async () => {
    expect(await options(U.musicResp, t.music)).toEqual(["collaborator"]);
    expect(await options(U.programResp, t.music)).toEqual([]);
    expect(await options(U.programResp, t.program)).toEqual(["collaborator"]);
    expect(await options(U.admin, t.music)).toEqual([
      "collaborator",
      "responsible",
    ]);
    expect(await options(U.admin, t.program)).toEqual([
      "collaborator",
      "responsible",
    ]);
    expect(await options(U.musicCollab, t.music)).toEqual([]);
    expect(await options(U.foreignAdmin, t.music)).toEqual([]);
    expect(await fail(options(null, t.music))).toMatch(/permission denied/);
  });
});

describe("el QR no aparece en la lista de enlaces del equipo", () => {
  it("la fila del QR no se lee desde el cliente, ni siquiera quien lo generó", async () => {
    const qr = await createQr(U.musicResp, t.music);
    const link = await createLink(U.musicResp, t.music);
    const visible = await w.as<{ id: string }>(
      U.musicResp,
      `select id from public.member_invite_links where org_id='${org}' and team_id='${t.music}'`,
    );
    const seen = visible.rows.map((r) => r.id);
    expect(seen).toContain(link.id);
    expect(seen).not.toContain(qr.id);
    const other = await w.as<{ id: string }>(
      U.soundResp,
      `select id from public.member_invite_links where org_id='${org}' and team_id='${t.music}'`,
    );
    expect(other.rows.map((r) => r.id)).not.toContain(qr.id);
  });
});

describe("unirse con el QR: el rol llega con el enlace", () => {
  it("un QR de Integrante deja la oferta a nombre del equipo, como el enlace", async () => {
    // Acct 16 ya tiene una oferta de music (el bucle de arriba); F1-18 protege
    // contra duplicados, así que este canje usa persona nueva.
    const qr = await createQr(U.musicResp, t.music);
    expect((await redeem(17, qr.token)).joined).toBe(true);
    expect(await offers(17)).toEqual([
      { team: "music", level: "collaborator", status: "pending" },
    ]);
    expect(await rolesOf(17)).toEqual([]);
  });

  it("un QR de Responsable de equipo llega como Responsable y se aplica al aceptar", async () => {
    const qr = await createQr(U.admin, t.music, "responsible");
    expect(await peek(19, qr.token)).toMatchObject({
      level: "responsible",
      areaKey: "music",
    });
    expect((await redeem(19, qr.token)).joined).toBe(true);
    const [offer] = await offers(19);
    expect(offer).toMatchObject({ team: "music", level: "responsible" });
    const accepted = await w.as(
      19,
      `select public.respond_invitation_offer(o.id, true) r from public.invitation_team_offers o
        where o.user_id='${newcomer(19)}' and o.team_id='${t.music}' and o.status='pending'`,
    );
    expect(accepted.rows).toHaveLength(1);
    expect(await rolesOf(19)).toEqual(["music:responsible"]);
  });

  it("un QR de Coordinador de reunión llega como Responsable de Coordinación", async () => {
    const qr = await createQr(U.admin, t.program, "responsible");
    // La pantalla del canje nombra el rol con esto: el equipo es Coordinación.
    expect(await peek(20, qr.token)).toMatchObject({
      level: "responsible",
      areaKey: "program",
    });
    expect((await redeem(20, qr.token)).joined).toBe(true);
    expect(await offers(20)).toEqual([
      { team: "program", level: "responsible", status: "pending" },
    ]);
  });

  it("quien entra por QR queda aprobado, igual que con el enlace copiable", async () => {
    expect(await memberState(21)).toMatchObject({ approved: false });
    const qr = await createQr(U.musicResp, t.music);
    expect((await redeem(21, qr.token)).joined).toBe(true);
    expect(await memberState(21)).toMatchObject({
      status: "approved",
      approved: true,
    });
    // Y el enlace copiable sigue comportándose igual (30 días, Integrante).
    const link = await createLink(U.musicResp, t.music);
    expect(await peek(22, link.token)).toMatchObject({ state: "pending" });
  });

  it("si quien generó el QR deja de poder invitar, el QR no entra", async () => {
    const qr = await createQr(U.musicResp, t.music);
    await w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.musicResp)}';
       delete from public.area_roles where user_id='${id(U.musicResp)}';`,
    );
    expect(await redeem(15, qr.token)).toEqual({
      joined: false,
      reason: "inviter_revoked",
    });
    await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  });
});

describe("el enlace copiable no cambió", () => {
  it("sigue dando solo Integrante, con 30 días y un uso", async () => {
    const link = await createLink(U.musicResp, t.music);
    expect((await row(link.id)).days).toBe(LINK_DAYS);
    expect(await peek(22, link.token)).toMatchObject({ state: "pending" });
    expect((await redeem(22, link.token)).joined).toBe(true);
    expect(await offers(22)).toEqual([
      { team: "music", level: "collaborator", status: "pending" },
    ]);
    expect(await redeem(22, link.token)).toEqual({
      joined: false,
      reason: "used",
    });
  });
});

describe("F1-18 en el canje: una oferta pendiente no escribe nada", () => {
  it("responde offer_pending sin crear persona, sin tocar membresías y sin consumir el enlace", async () => {
    // Revisión previa a aplicar (27/11): el chequeo quedaba después de crear la
    // persona, así que cada intento dejaba una fila huérfana en `people`.
    const person = id(9023);
    await newAccount(23);
    const ref = await createLink(U.musicResp, t.music);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Nueva','Persona 23');
       insert into public.invitation_team_offers(org_id,link_id,person_id,user_id,team_id,level,expires_at,created_by)
       values('${org}','${ref.id}','${person}','${newcomer(23)}','${t.music}','collaborator',now()+interval '30 days','${id(U.musicResp)}');`,
    );
    const count = async () =>
      (
        await w.db.query<{ p: number; m: number }>(
          `select (select count(*) from public.people where org_id='${org}')::int p,
                  (select count(*) from public.memberships where org_id='${org}')::int m`,
        )
      ).rows[0];
    const before = await count();
    const link = await createLink(U.musicResp, t.music);
    expect(await redeem(23, link.token)).toEqual({
      joined: false,
      reason: "offer_pending",
    });
    expect(await count()).toEqual(before);
    expect((await row(link.id)).redeemed).toBe(false);
  });
});
