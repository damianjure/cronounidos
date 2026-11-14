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

  it("the Responsable de Programa and Administración cannot use it to fill Programa; only Administración may", async () => {
    await expect(
      create(U.programResp, t.program, "Programa", "Intruso"),
    ).rejects.toThrow();
    expect(await create(U.admin, t.music, "Admin", "Crea")).toBeTruthy();
  });

  it("refuses an inactive team and invalid names", async () => {
    await expect(create(U.musicResp, t.music, "", "Prueba")).rejects.toThrow();
    await expect(create(U.musicResp, t.music, "Ana", "   ")).rejects.toThrow();
    await expect(
      create(U.musicResp, t.music, "x".repeat(101), "Prueba"),
    ).rejects.toThrow();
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

  it("refuses a duplicate by full name (ignoring case and accents) or by contact email, unless explicitly allowed", async () => {
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${person(1)}','${org}','José','Pérez');
       insert into public.people(id,org_id,first_name,last_name) values('${person(2)}','${org}','Otra','Persona');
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
});
