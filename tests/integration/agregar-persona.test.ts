import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Owner decision of 29/12/2026: one sheet «Agregar persona». Coordinación asks,
// the team's Responsable confirms (Admin where nobody leads with an account),
// and everything sent before the change keeps working. Fictitious data.
const MIGRATION = "20270218135900_agregar_persona_confirmada.sql";
let w: World;
let t: Record<string, string>;
let seq = 500;
const free = id(601); // Coordinación runs it, nobody leads it
const alone = id(602); // Coordinación does not run it, nobody leads it

const rows = async <T>(sql: string) => (await w.db.query<T>(sql)).rows;
const count = async (sql: string) =>
  (await rows<{ n: number }>(`select count(*)::int n from ${sql}`))[0].n;
const one = async <T>(by: number | null, sql: string) =>
  (await w.as<{ r: T }>(by, `select ${sql} r`)).rows[0].r;
const fail = (p: Promise<unknown>) =>
  p.then(
    () => "ALLOWED",
    (e: Error) => e.message,
  );
const lit = (s: string | null) =>
  s === null ? "null" : `'${s.replace(/'/g, "''")}'`;

async function person(first: string, ...teams: string[]) {
  const p = id(++seq);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${p}','${org}','${first}','Ficticia');` +
      teams
        .map(
          (team) =>
            `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${p}');`,
        )
        .join(""),
  );
  return p;
}
async function account(p: string | null = null, status = "approved") {
  const n = ++seq;
  await w.db.exec(
    `insert into auth.users(id,email,email_confirmed_at) values('${id(n)}','cuenta${n}@example.invalid',now());
     update public.profiles set first_name='Cuenta',last_name='N${n}',display_name='Cuenta N${n}',approved_at=now(),profile_completed_at=now()
      ${p ? `,org_id='${org}',person_id='${p}'` : ""} where user_id='${id(n)}';` +
      (p
        ? `insert into public.memberships(org_id,user_id,status) values('${org}','${id(n)}','${status}') on conflict do nothing;`
        : ""),
  );
  return n;
}
type Ask = {
  first?: string;
  person?: string;
  email?: string;
  note?: string;
  request?: string;
};
const ask = (by: number | null, team: string, a: Ask) =>
  one<string>(
    by,
    `public.ask_team_person('${org}','${team}',${lit(a.first ?? null)},${lit(a.first ? "Ficticia" : null)},${lit(a.note ?? null)},'${a.request ?? id(++seq)}',${lit(a.person ?? null)},${lit(a.email ?? null)})`,
  );
const answer = (by: number | null, request: string, accept = true) =>
  one<string>(
    by,
    `public.resolve_team_person_request('${request}',${accept},null,false)`,
  );
const statusOf = async (request: string) =>
  (
    await rows<{ status: string }>(
      `select status from public.team_person_requests where id='${request}'`,
    )
  )[0]?.status;
const invite = (by: number, p: string, team: string, level = "collaborator") =>
  one<string>(
    by,
    `public.invite_person_access('${org}','${p}','${p.slice(-4)}@example.invalid',null,'[{"team":"${team}","level":"${level}"}]'::jsonb)`,
  );
const told = (user: number, kind = "team_person_requested") =>
  count(
    `public.assignment_notifications where kind='${kind}' and user_id='${id(user)}'`,
  );
type Team = {
  id: string;
  mode: string;
  confirmer: string | null;
  create: string | null;
  invite: boolean;
};
const addable = async (by: number | null) =>
  Object.fromEntries(
    (await one<Team[]>(by, `public.list_addable_teams('${org}')`)).map((x) => [
      x.id,
      x,
    ]),
  );
type Someone = {
  person: string | null;
  user: string | null;
  name: string;
  inTeam: boolean;
  account: boolean;
  invited: boolean;
  asked: boolean;
};
const people = (by: number | null, team: string) =>
  one<Someone[]>(by, `public.team_add_people('${org}','${team}')`);

// The recipe at the top of the migration, taken from the file itself.
const recipe = readFileSync(`supabase/migrations/${MIGRATION}`, "utf8")
  .split("-- Rollback. BEFORE")[1]
  .split("\n\n")[0]
  .split("\n");
const sql = (from: string, to?: string) => {
  const start = recipe.findIndex((l) => l.includes(from));
  const end = to ? recipe.findIndex((l) => l.includes(to)) : recipe.length;
  return recipe
    .slice(start + 1, end)
    .filter((l) =>
      /^-- {3,}(select|join|where|and|'|drop|revoke|grant|alter)/.test(l),
    )
    .map((l) => l.slice(2))
    .join("\n");
};
const replaced = [
  "request_team_person",
  "resolve_team_person_request",
  "settle_team_person_requests",
  "list_team_person_requests",
  "invite_person_access",
  "create_member_link",
  "may_make_qr",
  "resolve_team_request",
  "can_read_request_note",
];
const snapshot = () =>
  rows<{ name: string; def: string; anon: boolean; user: boolean }>(
    `select p.proname name, pg_get_functiondef(p.oid) def,
            has_function_privilege('anon', p.oid, 'execute') anon,
            has_function_privilege('authenticated', p.oid, 'execute') "user"
       from pg_proc p where p.proname in (${replaced.map((x) => `'${x}'`)}) order by 1`,
  );
let previous: Awaited<ReturnType<typeof snapshot>>;
let saved: string;
let oldRequest: string;

// Made by Coordinación before the change, while it could still invite anyone.
let before: { person: string; request: string; link: string; qr: string };
beforeAll(async () => {
  w = await World.create(0, MIGRATION);
  t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.pastor, "consulta");
  await w.db.exec(
    `insert into public.teams(id,org_id,name,program_managed) values('${free}','${org}','Café',true),('${alone}','${org}','Traslados',false)`,
  );
  const invited = await person("Previa");
  before = {
    person: invited,
    request: await invite(U.programResp, invited, t.music),
    link: (
      await one<{ token: string }>(
        U.programResp,
        `public.create_member_link('${org}','${t.music}')`,
      )
    ).token,
    qr: (
      await one<{ token: string }>(
        U.programResp,
        `public.create_qr_link('${org}','${t.music}','collaborator')`,
      )
    ).token,
  };
  oldRequest = await one<string>(
    U.programResp,
    `public.request_team_person('${org}','${t.music}','Anterior','Ficticia',null,'${id(++seq)}')`,
  );
  previous = await snapshot();
  saved = Object.values(
    (await rows<Record<string, string>>(sql("BEFORE", "Then,"))).map(
      (r) => Object.values(r)[0],
    ),
  ).join("\n");
  await w.applyFrom(MIGRATION);
  // A notice from before has no request id: it is known by its title, which
  // carries the name the team had then (it became «A&A» on 02/01/2027).
  await w.db.exec(
    `update public.teams set name='Música' where id='${t.music}'`,
  );
}, 120_000);
afterAll(async () => await w?.db.close());

describe("lo enviado antes sigue valiendo", () => {
  it("la invitación de Coordinación se envía, se acepta y llega como oferta de Integrante", async () => {
    const { attemptId } = await one<{ attemptId: string }>(
      U.programResp,
      `public.claim_directory_invitation('${org}','${before.request}')`,
    );
    const n = ++seq;
    await w.db.exec(
      `insert into auth.users(id,email,email_confirmed_at) values('${id(n)}','${before.person.slice(-4)}@example.invalid',now());`,
    );
    await one(
      U.programResp,
      `public.finish_directory_invitation('${org}','${before.request}','${attemptId}','${id(n)}',true)`,
    );
    expect(await one(n, `public.claim_my_invitation()`)).toMatchObject({
      approved: true,
    });
    const [offer] = await rows<{ id: string }>(
      `select id from public.invitation_team_offers where user_id='${id(n)}' and team_id='${t.music}'`,
    );
    expect(
      await one(n, `public.respond_invitation_offer('${offer.id}',true)`),
    ).toMatchObject({ ok: true });
    expect(
      await rows(
        `select level from public.area_roles where user_id='${id(n)}'`,
      ),
    ).toEqual([{ level: "collaborator" }]);
  });
  it("el enlace y el QR de Coordinación se usan", async () => {
    for (const token of [before.link, before.qr])
      expect(
        await one(await account(), `public.redeem_member_link('${token}')`),
      ).toMatchObject({ joined: true });
  });
});

describe("quién agrega directo y quién pide", () => {
  it("cada rol ve sus equipos, con quién confirma", async () => {
    const mine = await addable(U.programResp);
    expect(mine[t.music]).toMatchObject({
      mode: "ask",
      create: null,
      invite: false,
    });
    expect(mine[t.music].confirmer).toBeTruthy();
    expect(mine[alone]).toMatchObject({ mode: "ask", confirmer: null });
    expect(mine[free]).toMatchObject({
      mode: "direct",
      create: "directory",
      invite: true,
    });
    expect(mine[t.program]).toMatchObject({ mode: "direct", invite: true });

    const admin = await addable(U.admin);
    for (const team of [t.music, t.program, free, alone])
      expect(admin[team]).toMatchObject({
        mode: "direct",
        create: "team",
        invite: true,
      });
    const lead = await addable(U.musicResp);
    expect(Object.keys(lead)).toEqual([t.music]);
    expect(lead[t.music]).toMatchObject({
      mode: "direct",
      create: "team",
      invite: true,
    });
  });
  it("Integrante, Integrante de Coordinación, Pastor y otra iglesia no ven ninguno; anon no la ejecuta", async () => {
    for (const by of [
      U.musicCollab,
      U.programCollab,
      U.pastor,
      U.plain,
      U.foreignAdmin,
    ]) {
      expect(await addable(by)).toEqual({});
      expect(await fail(people(by, t.music))).toBe("Forbidden");
    }
    expect(await fail(addable(null))).toMatch(/permission denied/);
    expect(await fail(people(null, t.music))).toMatch(/permission denied/);
  });
  it("Coordinación no crea invitación, enlace ni QR donde confirma otro, y sí donde no", async () => {
    for (const team of [t.music, alone]) {
      expect(
        await fail(invite(U.programResp, await person("Directa"), team)),
      ).toBe("Team confirmation required");
      expect(
        await fail(
          one(U.programResp, `public.create_member_link('${org}','${team}')`),
        ),
      ).toBe("Team confirmation required");
      expect(
        await fail(
          one(
            U.programResp,
            `public.create_qr_link('${org}','${team}','collaborator')`,
          ),
        ),
      ).toBe("Forbidden");
    }
    for (const team of [free, t.program])
      expect(
        await invite(U.programResp, await person("Suya"), team),
      ).toBeTruthy();
    // Who leads a team is named by Admin only, also where nobody leads it.
    const lead = await person("Líder");
    expect(await fail(invite(U.programResp, lead, free, "responsible"))).toBe(
      "Forbidden",
    );
    expect(await invite(U.admin, lead, free, "responsible")).toBeTruthy();
    for (const by of [U.musicResp, U.admin])
      expect(
        await invite(by, await person("Propia", t.music), t.music),
      ).toBeTruthy();
  });
  it("team_add_people: el identificador de la cuenta solo a quien maneja el equipo", async () => {
    const p = await person("Lista", t.music);
    await account(p);
    const find = async (by: number) =>
      (await people(by, t.music)).find((x) => x.person === p);
    expect(await find(U.programResp)).toMatchObject({
      inTeam: true,
      account: true,
      user: null,
    });
    expect((await find(U.musicResp))?.user).toBeTruthy();
    expect((await find(U.admin))?.user).toBeTruthy();
  });
  it("team_add_people: el Responsable no recibe la lista de toda la iglesia", async () => {
    const p = await person("Lejana", t.sound);
    const has = async (by: number, team: string) =>
      (await people(by, team)).some((x) => x.person === p);
    const visible = await one<boolean>(
      U.musicResp,
      `exists(select 1 from public.people where id='${p}')`,
    );
    expect(await has(U.musicResp, t.music)).toBe(visible);
    expect(await has(U.soundResp, t.sound)).toBe(true);
  });
});

describe("pedir", () => {
  it("solo Coordinación y Admin; nadie más, ni con la cuenta suspendida", async () => {
    for (const by of [
      U.musicResp,
      U.soundResp,
      U.musicCollab,
      U.programCollab,
      U.pastor,
      U.plain,
      U.foreignAdmin,
    ])
      expect(await fail(ask(by, t.music, { first: "Nadie" }))).toBe(
        "Forbidden",
      );
    expect(await fail(ask(null, t.music, { first: "Nadie" }))).toMatch(
      /permission denied/,
    );
    await w.db.exec(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.programResp)}'`,
    );
    expect(await fail(ask(U.programResp, t.music, { first: "Nadie" }))).toBe(
      "Forbidden",
    );
    expect(await addable(U.programResp)).toEqual({});
    await w.db.exec(
      `update public.memberships set status='approved' where org_id='${org}' and user_id='${id(U.programResp)}'`,
    );
    expect(
      await count("public.team_person_requests where first_name='Nadie'"),
    ).toBe(0);
  });
  it("donde agrega directo no hay nada que pedir", async () => {
    expect(await fail(ask(U.programResp, free, { first: "Nadie" }))).toBe(
      "Team has no Responsable",
    );
    expect(await fail(ask(U.programResp, t.program, { first: "Nadie" }))).toBe(
      "Invalid team",
    );
    expect(
      await fail(ask(U.programResp, w.foreignTeam, { first: "Nadie" })),
    ).toBe("Invalid team");
  });
  it("sin Responsable con cuenta confirma Admin, y se le avisa una vez", async () => {
    const seen = await told(U.admin);
    const r = await ask(U.programResp, alone, { first: "Alma" });
    expect(await told(U.admin)).toBe(seen + 1);
    await one(
      U.programResp,
      `(select count(*) from public.list_team_person_requests('${org}',null))`,
    );
    expect(await told(U.admin)).toBe(seen + 1);
    for (const by of [U.programResp, U.musicResp, U.pastor, U.foreignAdmin])
      expect(await fail(answer(by, r))).toBe("Not allowed");
    expect(await answer(U.admin, r)).toBe("accepted");
    expect(
      await count(
        `public.team_memberships m join public.people p on p.id=m.person_id where p.first_name='Alma' and m.team_id='${alone}'`,
      ),
    ).toBe(1);
  });
  it("un Responsable con la cuenta suspendida no cuenta: confirma Admin", async () => {
    const set = (status: string) =>
      w.db.exec(
        `update public.memberships set status='${status}' where org_id='${org}' and user_id='${id(U.soundResp)}'`,
      );
    await set("suspended");
    const seen = await told(U.admin);
    const r = await ask(U.programResp, t.sound, { first: "Bruno" });
    expect((await addable(U.programResp))[t.sound].confirmer).toBeNull();
    expect(await told(U.admin)).toBe(seen + 1);
    expect(await fail(answer(U.soundResp, r))).toBe("Not allowed");
    await set("approved");
    expect(await answer(U.soundResp, r, false)).toBe("rejected");
  });
  it("el correo se guarda para quien confirma, que es quien invita", async () => {
    const r = await ask(U.programResp, t.music, {
      first: "Carla",
      email: " Carla@Example.invalid ",
    });
    const list = (by: number) =>
      w.as<{ id: string; email: string; confirmer: string | null }>(
        by,
        `select * from public.list_team_person_requests('${org}',null) where id='${r}'`,
      );
    expect((await list(U.musicResp)).rows[0]).toMatchObject({
      email: "carla@example.invalid",
      existing: false,
    });
    expect((await list(U.programResp)).rows[0].confirmer).toBeTruthy();
    expect((await list(U.soundResp)).rows).toEqual([]);
    expect(await answer(U.musicResp, r)).toBe("accepted");
    const [{ person_id }] = await rows<{ person_id: string }>(
      `select person_id from public.team_person_requests where id='${r}'`,
    );
    expect(await invite(U.musicResp, person_id, t.music)).toBeTruthy();
    expect(
      await fail(ask(U.programResp, t.music, { first: "Dora", email: "no" })),
    ).toBe("Invalid email");
  });
});

describe("pedir a alguien del directorio", () => {
  it("sin cuenta: al confirmar queda en el equipo, sin otra ficha", async () => {
    const p = await person("Elena");
    const r = await ask(U.programResp, t.music, { person: p });
    expect(
      (await people(U.programResp, t.music)).find((x) => x.person === p),
    ).toMatchObject({ asked: true, inTeam: false });
    expect(await fail(ask(U.programResp, t.music, { person: p }))).toBe(
      "Request already exists",
    );
    expect(await answer(U.musicResp, r)).toBe("accepted");
    expect(await count(`public.people where first_name='Elena'`)).toBe(1);
    expect(
      await count(
        `public.team_memberships where person_id='${p}' and team_id='${t.music}'`,
      ),
    ).toBe(1);
    expect(await fail(ask(U.programResp, t.music, { person: p }))).toBe(
      "Already in the team",
    );
    // Already on the list, without an account: what is left is the invitation.
    expect(
      await ask(U.programResp, t.music, {
        person: p,
        email: "elena@example.invalid",
      }),
    ).toBeTruthy();
  });
  it("con cuenta: al confirmar recibe una oferta, y entra cuando acepta", async () => {
    const p = await person("Fabio");
    const n = await account(p);
    const r = await ask(U.programResp, t.music, { person: p });
    expect(
      await count(`public.invitation_team_offers where user_id='${id(n)}'`),
    ).toBe(0);
    expect(await answer(U.musicResp, r)).toBe("offered");
    expect(await count(`public.area_roles where user_id='${id(n)}'`)).toBe(0);
    const [offer] = await rows<{ id: string; level: string }>(
      `select id,level from public.invitation_team_offers where user_id='${id(n)}'`,
    );
    expect(offer.level).toBe("collaborator");
    await one(n, `public.respond_invitation_offer('${offer.id}',true)`);
    expect(
      await rows(
        `select team_id,level from public.area_roles where user_id='${id(n)}'`,
      ),
    ).toEqual([{ team_id: t.music, level: "collaborator" }]);
  });
  it("rechazado no toca a la persona", async () => {
    const p = await person("Gala");
    const r = await ask(U.programResp, t.music, { person: p });
    expect(await answer(U.musicResp, r, false)).toBe("rejected");
    expect(await count(`public.team_memberships where person_id='${p}'`)).toBe(
      0,
    );
    expect(await statusOf(r)).toBe("rejected");
  });
  it("una cuenta suspendida, una ficha de otra iglesia o inexistente responden lo mismo; tampoco uno mismo", async () => {
    const suspended = await person("Hilda");
    await account(suspended, "suspended");
    const foreign = id(++seq);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) select '${foreign}', org_id,'Otra','Iglesia' from public.teams where id='${w.foreignTeam}'`,
    );
    for (const p of [suspended, foreign, id(9998)])
      expect(await fail(ask(U.programResp, t.music, { person: p }))).toBe(
        "Invalid person",
      );
  });
});

describe("el Responsable nombrado después del pedido", () => {
  it("recibe un aviso, y uno solo", async () => {
    const team = id(603);
    await w.db.exec(
      `insert into public.teams(id,org_id,name,program_managed) values('${team}','${org}','Anuncios',false)`,
    );
    const r = await ask(U.programResp, team, { first: "Irma" });
    const n = await account(await person("Nueva"));
    expect(await told(n)).toBe(0);
    await w.save(n, null, [{ team, level: "responsible" }]);
    expect(await told(n)).toBe(1);
    // Saved again and listed again: nothing new.
    await w.save(n, null, [{ team, level: "responsible" }]);
    for (const by of [n, U.programResp, U.admin])
      await one(
        by,
        `(select count(*) from public.list_team_person_requests('${org}',null))`,
      );
    expect(await told(n)).toBe(1);
    expect(await answer(n, r)).toBe("accepted");
  });
  it("un pedido anterior al cambio no vuelve a avisar a quien ya sabía", async () => {
    const seen = () =>
      count(
        `public.assignment_notifications where user_id='${id(U.musicResp)}' and payload_json->>'title' like '%Anterior Ficticia%'`,
      );
    expect(await seen()).toBe(1);
    await one(
      U.musicResp,
      `(select count(*) from public.list_team_person_requests('${org}',null))`,
    );
    expect(await seen()).toBe(1);
    expect(await answer(U.musicResp, oldRequest, false)).toBe("rejected");
  });
  it("quien lo ve por el equipo de otro no recibe nada", async () => {
    const seen = await told(U.soundResp);
    await ask(U.programResp, t.music, { first: "Julia" });
    expect(await told(U.soundResp)).toBe(seen);
  });
});

describe("quién lee el correo de un pedido", () => {
  it("la columna, leída directo: quien pidió, el Responsable del equipo y Admin", async () => {
    const other = await account(await person("Coordina"));
    await w.save(other, null, [{ team: t.program, level: "responsible" }]);
    const r = await ask(U.programResp, t.music, {
      first: "Quela",
      email: "quela@example.invalid",
    });
    const email = (by: number | null) =>
      one<string | null>(
        by,
        `(select string_agg(email,',') from public.team_person_requests where id='${r}')`,
      );
    for (const by of [U.programResp, U.musicResp, U.admin])
      expect(await email(by)).toBe("quela@example.invalid");
    for (const by of [
      other,
      U.soundResp,
      U.musicCollab,
      U.programCollab,
      U.pastor,
      U.plain,
      U.foreignAdmin,
    ])
      expect(await email(by)).toBeNull();
    expect(await fail(email(null))).toMatch(/permission denied/);
    await w.save(other, null, []);
  });
});

describe("quien pidió pasa a ser Responsable del equipo", () => {
  const leads = (...teams: string[]) =>
    w.save(U.programResp, null, [
      { team: t.program, level: "responsible" },
      ...teams.map((team) => ({ team, level: "responsible" })),
    ]);
  const look = () =>
    one(
      U.programResp,
      `(select count(*) from public.list_team_person_requests('${org}',null))`,
    );
  it("con otro Responsable no confirma su propio pedido: lo confirma el otro", async () => {
    const r = await ask(U.programResp, t.sound, { first: "Ulises" });
    await leads(t.sound);
    await look();
    expect(await statusOf(r)).toBe("pending");
    expect(await fail(answer(U.programResp, r))).toBe("Not allowed");
    expect(await answer(U.soundResp, r)).toBe("accepted");
    await leads();
  });
  it("si es el único, el pedido queda sin efecto, se le avisa una vez y agrega directo", async () => {
    const r = await ask(U.programResp, alone, { first: "Vera" });
    await leads(alone);
    const seen = await told(U.programResp, "team_person_void");
    expect(await fail(answer(U.programResp, r))).toBe("Not allowed");
    await look();
    await look();
    expect(
      await rows(
        `select status,void from public.team_person_requests where id='${r}'`,
      ),
    ).toEqual([{ status: "cancelled", void: true }]);
    expect(await told(U.programResp, "team_person_void")).toBe(seen + 1);
    expect(
      await count(
        `public.assignment_notifications where kind='team_person_void' and payload_json->>'title'='Sos Responsable de Traslados: podés agregar a Vera Ficticia directo'`,
      ),
    ).toBe(1);
    expect(await answer(U.admin, r)).toBe("void");
    expect(await count(`public.people where first_name='Vera'`)).toBe(0);
    expect((await addable(U.programResp))[alone].mode).toBe("direct");
    await leads();
  });
});

describe("ofertas vencidas", () => {
  const offers = (n: number) =>
    rows<{ id: string; status: string; join_request_id: string }>(
      `select id,status,join_request_id from public.invitation_team_offers where user_id='${id(n)}' order by created_at`,
    );
  const lapse = (n: number) =>
    w.db.exec(
      `update public.invitation_team_offers set expires_at=now()-interval '1 day' where user_id='${id(n)}'`,
    );
  it("repetir el pedido deja una oferta que se puede aceptar", async () => {
    const p = await person("Karen");
    const n = await account(p);
    expect(
      await answer(
        U.musicResp,
        await ask(U.programResp, t.music, { person: p }),
      ),
    ).toBe("offered");
    // Still open: no second one.
    expect(
      await answer(
        U.musicResp,
        await ask(U.programResp, t.music, { person: p }),
      ),
    ).toBe("offered");
    expect((await offers(n)).map((o) => o.status)).toEqual(["pending"]);
    await lapse(n);
    expect(
      await answer(
        U.musicResp,
        await ask(U.programResp, t.music, { person: p }),
      ),
    ).toBe("offered");
    const list = await offers(n);
    expect(list.map((o) => o.status)).toEqual(["expired", "pending"]);
    expect(
      await one(n, `public.respond_invitation_offer('${list[1].id}',true)`),
    ).toMatchObject({ ok: true });
  });
  it("lo mismo con «Pedir para otro equipo»", async () => {
    const p = await person("Laura", t.music);
    const n = await account(p);
    const join = await one<string>(
      U.musicResp,
      `public.request_team_for_person('${org}','${p}','${t.sound}',null)`,
    );
    const approve = () =>
      one(U.soundResp, `public.resolve_team_request('${join}',true)`);
    await approve();
    await lapse(n);
    await w.db.exec(
      `update public.team_join_requests set status='pending',decided_by=null,decided_at=null where id='${join}'`,
    );
    await approve();
    expect((await offers(n)).map((o) => o.status)).toEqual([
      "expired",
      "pending",
    ]);
  });
});

describe("la vía anterior sigue la misma regla", () => {
  const listed = async (by: number, join: string) =>
    (
      await w.as<{ id: string }>(
        by,
        `select id from public.list_team_join_requests('${org}',null)`,
      )
    ).rows.some((x) => x.id === join);
  const noted = async (by: number, join: string) =>
    (
      await w.as<{ id: string }>(
        by,
        `select id from public.team_join_request_notes('${org}',null)`,
      )
    ).rows.some((x) => x.id === join);
  const resolve = (by: number | null, join: string) =>
    fail(one(by, `public.resolve_team_request('${join}',true)`));
  async function elsewhere(team: string) {
    const p = await person("Ruta", t.music);
    await account(p);
    return one<string>(
      U.musicResp,
      `public.request_team_for_person('${org}','${p}','${team}','Nota')`,
    );
  }
  it("sin Responsable ni Coordinación a cargo confirma Admin, no Coordinación", async () => {
    const join = await elsewhere(alone);
    for (const by of [
      U.programResp,
      U.programCollab,
      U.soundResp,
      U.musicCollab,
      U.pastor,
      U.foreignAdmin,
    ]) {
      expect(await listed(by, join)).toBe(false);
      expect(await noted(by, join)).toBe(false);
      expect(await resolve(by, join)).toBe("Not allowed");
    }
    expect(await resolve(null, join)).toMatch(/permission denied/);
    expect(await listed(U.admin, join)).toBe(true);
    expect(await noted(U.admin, join)).toBe(true);
    expect(await resolve(U.admin, join)).toBe("ALLOWED");
  });
  it("en un equipo que Coordinación gestiona sigue confirmando Coordinación", async () => {
    const join = await elsewhere(free);
    expect(await listed(U.programResp, join)).toBe(true);
    expect(await noted(U.programResp, join)).toBe(true);
    expect(await resolve(U.programResp, join)).toBe("ALLOWED");
  });
  it("con Responsable sigue confirmando el Responsable, y no Coordinación", async () => {
    const join = await elsewhere(t.sound);
    expect(await listed(U.programResp, join)).toBe(false);
    expect(await resolve(U.programResp, join)).toBe("Not allowed");
    expect(await resolve(U.soundResp, join)).toBe("ALLOWED");
  });
  it("lo que pide la propia persona desde su perfil tampoco lo confirma Coordinación", async () => {
    const p = await person("Perfil");
    const n = await account(p);
    const join = id(++seq);
    await w.db.exec(
      `insert into public.team_join_requests(id,org_id,team_id,person_id,user_id,status) values('${join}','${org}','${alone}','${p}','${id(n)}','pending')`,
    );
    expect(await resolve(U.programResp, join)).toBe("Not allowed");
    expect(await noted(U.programResp, join)).toBe(false);
    expect(await resolve(U.admin, join)).toBe("ALLOWED");
  });
});

describe("quién ve invitaciones y pedidos en la lista", () => {
  it("solo quien agrega o pide en ese equipo; no un Integrante con «Manejar integrantes»", async () => {
    const invited = await person("Mora", t.music);
    await invite(U.musicResp, invited, t.music);
    await w.db.exec(
      `update public.directory_access_requests set status='pending' where person_id='${invited}'`,
    );
    const asked = await person("Nadia", t.music);
    await ask(U.programResp, t.music, {
      person: asked,
      email: "nadia@example.invalid",
    });
    await w.db.exec(
      `insert into public.member_faculties(org_id,team_id,user_id,faculty) values('${org}','${t.music}','${id(U.musicCollab)}','manage_members')`,
    );
    const seen = async (by: number) => {
      const list = await people(by, t.music);
      return [
        list.find((x) => x.person === invited)?.invited,
        list.find((x) => x.person === asked)?.asked,
      ];
    };
    for (const by of [U.admin, U.musicResp, U.programResp])
      expect(await seen(by)).toEqual([true, true]);
    expect(await seen(U.musicCollab)).toEqual([false, false]);
    await w.db.exec(
      `delete from public.member_faculties where user_id='${id(U.musicCollab)}'`,
    );
  });
});

describe("si se corta entre confirmar e invitar", () => {
  const offeredRetry = async (by: number, request: string) =>
    (
      await w.as<{ invitationRetry: boolean }>(
        by,
        `select "invitationRetry" from public.list_team_person_requests('${org}',null) where id='${request}'`,
      )
    ).rows[0]?.invitationRetry;

  const wants = async (first: string) => {
    const r = await ask(U.programResp, t.music, {
      first,
      email: `${first.toLowerCase()}@example.invalid`,
    });
    expect(await answer(U.musicResp, r)).toBe("accepted");
    const [{ person_id }] = await rows<{ person_id: string }>(
      `select person_id from public.team_person_requests where id='${r}'`,
    );
    return { r, p: person_id };
  };
  it("repetir la respuesta permite invitar, sin otra persona ni otro aviso", async () => {
    const { r, p } = await wants("Olga");
    expect(await offeredRetry(U.musicResp, r)).toBe(true);
    expect(await offeredRetry(U.programResp, r)).toBe(false);
    expect(await offeredRetry(U.soundResp, r)).toBeUndefined();
    const seen = await told(U.programResp, "team_person_accepted");
    expect(await answer(U.musicResp, r)).toBe("accepted");
    // The invitation was stored but not sent: still pending work.
    await invite(U.musicResp, p, t.music);
    expect(await offeredRetry(U.musicResp, r)).toBe(true);
    expect(await answer(U.musicResp, r)).toBe("accepted");
    expect(await count(`public.people where first_name='Olga'`)).toBe(1);
    expect(await told(U.programResp, "team_person_accepted")).toBe(seen);
    // Only who could answer, and only the same answer.
    for (const by of [
      U.programResp,
      U.soundResp,
      U.musicCollab,
      U.pastor,
      U.foreignAdmin,
    ])
      expect(await fail(answer(by, r))).toBe("Not allowed");
    expect(await fail(answer(U.musicResp, r, false))).toBe(
      "Request already decided",
    );
  });
  it("con la invitación en curso, enviada, cancelada o aceptada no se repite", async () => {
    const { r, p } = await wants("Paula");
    await invite(U.musicResp, p, t.music);
    for (const status of [
      "sending",
      "pending",
      "needs_review",
      "cancelled",
      "approved",
    ]) {
      await w.db.exec(
        `update public.directory_access_requests set status='${status}',attempted_at=now() where person_id='${p}'`,
      );
      expect(await offeredRetry(U.musicResp, r), status).toBe(false);
      expect(await fail(answer(U.musicResp, r)), status).toBe(
        "Request already decided",
      );
    }
  });
  it("sin correo, ya con cuenta o fuera del equipo no queda nada por completar", async () => {
    const plain = await ask(U.programResp, t.music, { first: "Rita" });
    expect(await answer(U.musicResp, plain)).toBe("accepted");
    expect(await offeredRetry(U.musicResp, plain)).toBe(false);
    expect(await fail(answer(U.musicResp, plain))).toBe(
      "Request already decided",
    );
    const joined = await wants("Sara");
    await account(joined.p);
    expect(await offeredRetry(U.musicResp, joined.r)).toBe(false);
    expect(await fail(answer(U.musicResp, joined.r))).toBe(
      "Request already decided",
    );
    const left = await wants("Tina");
    await w.db.exec(
      `delete from public.team_memberships where person_id='${left.p}'`,
    );
    expect(await offeredRetry(U.musicResp, left.r)).toBe(false);
    expect(await fail(answer(U.musicResp, left.r))).toBe(
      "Request already decided",
    );
  });
});

describe("permisos", () => {
  it("las internas no se llaman desde afuera y todas fijan search_path", async () => {
    for (const call of [
      `private.adds_to_team_directly('${org}','${id(U.admin)}','${t.music}')`,
      `private.asks_to_add('${org}','${t.music}')`,
      `private.tell_person_request_leads('${org}',null)`,
    ])
      expect(await fail(one(U.admin, call))).toMatch(/permission denied/);
    const fns = await rows<{ name: string; config: string; anon: boolean }>(
      `select p.proname name, p.proconfig::text config, has_function_privilege('anon', p.oid, 'execute') anon
         from pg_proc p where p.proname in ('adds_to_team_directly','asks_to_add','ask_team_person','request_team_person',
           'resolve_team_person_request','settle_team_person_requests','list_team_person_requests','list_addable_teams',
           'team_add_people','invite_person_access','create_member_link','may_make_qr',
           'resolve_team_request','can_read_request_note','tell_person_request_leads','tell_new_lead_of_person_requests')`,
    );
    expect(fns).toHaveLength(16);
    // Las que usan current_date suman la zona horaria (dia_de_buenos_aires).
    for (const f of fns)
      expect(
        {
          ...f,
          config: f.config.replace(
            ",TimeZone=America/Argentina/Buenos_Aires",
            "",
          ),
        },
        f.name,
      ).toMatchObject({
        config: '{"search_path=\\"\\""}',
        anon: false,
      });
  });
});

// Last: it takes the change away.
describe("reversa", () => {
  it("la receta del archivo deja las funciones, sus permisos y los pedidos como estaban", async () => {
    await w.db.exec(
      `update public.team_person_requests set status='cancelled',decided_at=now() where status='pending' and person_ref is not null`,
    );
    const kept = await count("public.team_person_requests");
    await w.db.exec(sql("Then,", "Run the saved definitions"));
    await w.db.exec(saved);
    await w.db.exec(sql("Run the saved definitions"));
    expect(await snapshot()).toEqual(previous);
    expect(await count("public.team_person_requests")).toBe(kept);
    expect(
      await fail(
        one(
          null,
          `(select count(*) from public.list_team_person_requests('${org}',null))`,
        ),
      ),
    ).toMatch(/permission denied/);
    await one(
      U.programResp,
      `public.request_team_person('${org}','${t.music}','Ultima','Ficticia',null,'${id(++seq)}')`,
    );
    await w.save(U.plain, null, [{ team: alone, level: "responsible" }]);
  });
});
