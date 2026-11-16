import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// A team Responsable adds a person to THEIR OWN team's list and nothing else.
// The invitation stays a separate step under private.user_may_invite.
let w: World;
let t: Record<string, string>;
const person = (n: number) => id(5000 + n);
const q = (s: string | null) =>
  s === null ? "null" : `'${s.replace(/'/g, "''")}'`;
const create = async (
  by: number | null,
  team: string,
  first: string,
  last: string,
  email: string | null = null,
  allow = false,
) =>
  (
    await w.as<{ r: string }>(
      by,
      `select public.create_team_person('${org}','${team}',${q(first)},${q(last)},${q(email)},${allow}) r`,
    )
  ).rows[0].r;
const count = async (sql: string) =>
  (await w.db.query<{ n: number }>(`select count(*)::int n from ${sql}`))
    .rows[0].n;

beforeAll(async () => {
  w = await World.create();
  t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
});
afterAll(async () => await w.db.close());

describe("create_team_person", () => {
  it("a Responsable creates one person, only in their own team, with no access, contacts or roles", async () => {
    const before = await count("public.people");
    const v = await create(U.musicResp, t.music, "Lucía", "Prueba");
    expect(v).toMatch(/^[0-9a-f-]{36}$/);
    expect(await count("public.people")).toBe(before + 1);
    expect(await count(`public.team_memberships where person_id='${v}'`)).toBe(
      1,
    );
    expect(
      await count(
        `public.team_memberships where person_id='${v}' and team_id='${t.music}'`,
      ),
    ).toBe(1);
    expect(await count(`public.person_contacts where person_id='${v}'`)).toBe(
      0,
    );
    expect(
      await count(`public.directory_access_requests where person_id='${v}'`),
    ).toBe(0);
    expect(await count(`public.people where id='${v}' and active`)).toBe(1);
  });

  it("refuses another team, Programa, another organization, an Integrante, Pastor, outsiders and anon", async () => {
    const before = await count("public.people");
    const cases: [number | null, string][] = [
      [U.musicResp, t.sound], // another team
      [U.musicResp, t.program], // Programa
      [U.musicResp, w.foreignTeam], // another organization's team
      [U.foreignResp, t.music], // a Responsable from another organization
      [U.soundResp, t.music], // Responsable of another team
      [U.musicCollab, t.music], // Integrante without the faculty
      [U.pastor, t.music],
      [U.plain, t.music],
      [null, t.music],
    ];
    for (const [by, team] of cases)
      await expect(create(by, team, "Nadie", "Autorizado")).rejects.toThrow();
    expect(await count("public.people")).toBe(before);
  });

  it("only Administración may fill Programa; the Responsable de Programa may not", async () => {
    await expect(
      create(U.programResp, t.program, "Programa", "Intruso"),
    ).rejects.toThrow();
    expect(await create(U.admin, t.music, "Admin", "Crea")).toBeTruthy();
    expect(await create(U.admin, t.program, "Admin", "Programa")).toBeTruthy();
    await expect(
      create(U.pastor, t.program, "Pastor", "Intruso"),
    ).rejects.toThrow();
  });

  it("refuses an inactive team and invalid names", async () => {
    await expect(create(U.musicResp, t.music, "", "Prueba")).rejects.toThrow();
    await expect(create(U.musicResp, t.music, "Ana", "   ")).rejects.toThrow();
    await expect(
      create(U.musicResp, t.music, "x".repeat(101), "Prueba"),
    ).rejects.toThrow();
    await expect(
      create(U.musicResp, t.music, "Ana", "Correo", "no-es-correo"),
    ).rejects.toThrow();
    await expect(create(U.admin, id(9999), "Ana", "Equipo")).rejects.toThrow();
    await w.db.exec(
      `update public.teams set active=false where id='${t.music}'`,
    );
    await expect(
      create(U.musicResp, t.music, "Ana", "Inactiva"),
    ).rejects.toThrow();
    await w.db.exec(
      `update public.teams set active=true where id='${t.music}'`,
    );
  });

  it("refuses a duplicate by full name (ignoring case and accents) or by the contact email of someone the caller can see, unless explicitly allowed", async () => {
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person(1)}','${org}','José','Pérez');
       insert into public.people(id,org_id,first_name,last_name) values('${person(2)}','${org}','Otra','Persona');
       insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${t.music}','${person(2)}');
       insert into public.person_contacts(org_id,person_id,email) values('${org}','${person(2)}','dup@example.invalid');`,
    );
    await expect(create(U.musicResp, t.music, "jose", "PEREZ")).rejects.toThrow(
      /Duplicate/,
    );
    await expect(
      create(U.musicResp, t.music, "Nombre", "Distinto", "DUP@example.invalid"),
    ).rejects.toThrow(/Duplicate/);
    const before = await count("public.people");
    expect(
      await create(U.musicResp, t.music, "José", "Pérez", null, true),
    ).toBeTruthy();
    expect(await count("public.people")).toBe(before + 1);
  });

  it("never reveals through the email check that a contact of another team exists", async () => {
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person(3)}','${org}','Ajena','Sonido');
       insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${t.sound}','${person(3)}');
       insert into public.person_contacts(org_id,person_id,email) values('${org}','${person(3)}','secreto@example.invalid');`,
    );
    await expect(
      create(
        U.musicResp,
        t.music,
        "Nueva",
        "Sinrelacion",
        "secreto@example.invalid",
      ),
    ).resolves.toBeTruthy();
  });

  it("an Integrante who was given the «assign» faculty still cannot add people: only the team's Responsable (or Administración)", async () => {
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.musicCollab)}','assign','${t.music}')`,
    );
    await expect(
      create(U.musicCollab, t.music, "Con", "Facultad"),
    ).rejects.toThrow();
    await w.db.exec(
      `delete from public.permission_grants where subject_user_id='${id(U.musicCollab)}' and permission='assign' and team_id='${t.music}'`,
    );
  });

  it("the new person can then be invited by their Responsable as Integrante, and by nobody else", async () => {
    const v = await create(U.musicResp, t.music, "Marta", "Invitable");
    const lv = JSON.stringify([{ team: t.music, level: "collaborator" }]);
    const inv = (by: number, levels = lv) =>
      w.as(
        by,
        `select public.invite_person_access('${org}','${v}','marta@example.invalid',null,'${levels}'::jsonb)`,
      );
    await expect(inv(U.soundResp)).rejects.toThrow();
    await expect(inv(U.musicCollab)).rejects.toThrow();
    await expect(
      inv(
        U.musicResp,
        JSON.stringify([{ team: t.sound, level: "collaborator" }]),
      ),
    ).rejects.toThrow();
    await expect(inv(U.musicResp)).resolves.toBeTruthy();
  });

  // DB-7: PGlite runs one connection, so a real race cannot be staged here; the
  // lock that serializes it is pinned on the live definition instead.
  it("serializes creations of the same name with an advisory lock", async () => {
    const def = (
      await w.as<{ d: string }>(
        null,
        "select pg_get_functiondef('public.create_team_person(uuid,uuid,text,text,text,boolean)'::regprocedure) d",
      )
    ).rows[0].d;
    expect(def).toContain("pg_advisory_xact_lock");
    expect(def.indexOf("pg_advisory_xact_lock")).toBeLessThan(
      def.indexOf("raise exception 'Duplicate'"),
    );
  });
});
