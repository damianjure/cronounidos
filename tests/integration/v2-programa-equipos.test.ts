import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// V2 stage 2, S6: Programa creates teams and names their Responsables, and
// manages the faculties of teams WITHOUT Responsable that Programa created or
// that Administración authorized (not of any team without Responsable).
let w: World;
const create = (by: number, name: string, o = org) =>
  w.as<{ id: string }>(by, `select public.create_team('${o}','${name}') as id`);
const teamId = async (by: number, name: string) =>
  (await create(by, name)).rows[0].id;
const managed = async (team: string) =>
  (
    await w.db.query<{ program_managed: boolean }>(
      `select program_managed from public.teams where id='${team}'`,
    )
  ).rows[0].program_managed;
const faculty = (by: number, team: string, user: number, on = true) =>
  w.as(
    by,
    `select public.set_member_faculty('${org}','${team}','${id(user)}','assign',${on})`,
  );
// E17 T3: naming is a proposal; this helper also lets the person accept it.
const naming = async (by: number, team: string, user: number, on = true) => {
  const r = await w.as(
    by,
    `select public.set_team_responsible('${team}','${id(user)}',${on})`,
  );
  if (on) {
    const p = await w.db.query<{ id: string }>(
      `select id from public.team_responsible_proposals where team_id='${team}' and user_id='${id(user)}' and status='pending'`,
    );
    for (const row of p.rows)
      await w.as(
        user,
        `select public.respond_team_responsible('${row.id}',true)`,
      );
  }
  return r;
};

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: t.program, level: "collaborator" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.pastor, "consulta");
});
afterAll(async () => await w.db.close());

describe("creating teams", () => {
  it("Responsable de Programa creates a team that Programa then manages", async () => {
    const t = await teamId(U.programResp, "Jóvenes");
    const r = await w.db.query<{
      name: string;
      active: boolean;
      area_key: string | null;
      org_id: string;
    }>(`select name,active,area_key,org_id from public.teams where id='${t}'`);
    expect(r.rows[0]).toEqual({
      name: "Jóvenes",
      active: true,
      area_key: null,
      org_id: org,
    });
    expect(await managed(t)).toBe(true);
  });

  it("a team Administración creates is not Programa's until authorized", async () => {
    const t = await teamId(U.admin, "Cocina");
    expect(await managed(t)).toBe(false);
  });

  it("a direct insert by Programa is flagged too, and the flag cannot be forged", async () => {
    await w.as(
      U.programResp,
      `insert into public.teams(org_id,name,program_managed) values('${org}','Directo',false)`,
    );
    const r = await w.db.query<{ program_managed: boolean }>(
      `select program_managed from public.teams where name='Directo'`,
    );
    expect(r.rows[0].program_managed).toBe(true);
    await w.as(
      U.admin,
      `insert into public.teams(org_id,name,program_managed) values('${org}','DeAdmin',true)`,
    );
    const a = await w.db.query<{ program_managed: boolean }>(
      `select program_managed from public.teams where name='DeAdmin'`,
    );
    expect(a.rows[0].program_managed).toBe(true); // Administración may set it
  });

  it("nobody else creates teams through the function: Integrante de Programa, Responsable de equipo, Pastor, outsiders, anon", async () => {
    for (const who of [
      U.programCollab,
      U.musicResp,
      U.pastor,
      U.plain,
      U.foreignAdmin,
    ])
      await expect(create(who, "Nuevo")).rejects.toThrow(/Forbidden/);
    await expect(
      w.as(null, `select public.create_team('${org}','Anon')`),
    ).rejects.toThrow();
    await expect(create(U.admin, "Otra", otherOrg)).rejects.toThrow(
      /Forbidden/,
    );
  });

  it("validates the name", async () => {
    for (const name of ["", "   ", "x".repeat(61), "Música"])
      await expect(create(U.programResp, name)).rejects.toThrow(
        /Invalid|duplicate|unique/,
      );
  });
});

describe("naming Responsables", () => {
  let team = "";
  beforeAll(async () => {
    team = await teamId(U.programResp, "Hospitalidad");
  });

  it("Programa names a Responsable of a team it created; the team scope is exactly the Responsable's", async () => {
    await naming(U.programResp, team, U.other);
    for (const p of [
      "assign",
      "confirm",
      "edit_roles",
      "read_people",
      "read_content",
    ]) {
      expect(await w.can(U.other, p, team)).toBe(true);
      expect(await w.can(U.other, p)).toBe(false);
      expect(await w.can(U.other, p, w.teams.music)).toBe(false);
    }
    expect(await w.can(U.other, "plan")).toBe(false);
    const lvl = await w.db.query(
      `select level from public.area_roles where team_id='${team}' and user_id='${id(U.other)}'`,
    );
    expect(lvl.rows).toEqual([{ level: "responsible" }]);
  });

  it("removing the Responsable removes its grants at once", async () => {
    await naming(U.programResp, team, U.other, false);
    expect(await w.can(U.other, "assign", team)).toBe(false);
    expect(await w.grants(U.other)).toEqual([]);
  });

  it("an Integrante named Responsable keeps no individual faculties", async () => {
    await w.save(U.soundCollab, null, [{ team, level: "collaborator" }]);
    await w.as(
      U.admin,
      `select public.set_member_faculty('${org}','${team}','${id(U.soundCollab)}','assign',true)`,
    );
    await naming(U.programResp, team, U.soundCollab);
    const f = await w.db.query(
      `select 1 from public.member_faculties where team_id='${team}'`,
    );
    expect(f.rows).toEqual([]);
    await naming(U.programResp, team, U.soundCollab, false);
    await w.save(U.soundCollab, null, []);
  });

  it("not on teams Programa did not create or authorize, nor base teams, nor Programa itself", async () => {
    const cocina = await w.db.query<{ id: string }>(
      `select id from public.teams where name='Cocina'`,
    );
    for (const t of [
      cocina.rows[0].id,
      w.teams.music,
      w.teams.sound_stream,
      w.teams.program,
    ])
      await expect(naming(U.programResp, t, U.other)).rejects.toThrow(
        /Forbidden/,
      );
  });

  it("only Programa's Responsable and Administración; target must be an approved member of the org", async () => {
    for (const who of [
      U.programCollab,
      U.musicResp,
      U.pastor,
      U.plain,
      U.foreignAdmin,
    ])
      await expect(naming(who, team, U.other)).rejects.toThrow(/Forbidden/);
    await expect(naming(U.programResp, team, U.foreignAdmin)).rejects.toThrow(
      /Invalid account/,
    );
  });
});

describe("faculties of teams without Responsable", () => {
  let mine = "";
  let unowned = "";
  beforeAll(async () => {
    mine = await teamId(U.programResp, "Alabanza niños");
    unowned = (
      await w.db.query<{ id: string }>(
        `select id from public.teams where name='Cocina'`,
      )
    ).rows[0].id;
    await w.save(U.soundCollab, null, [{ team: mine, level: "collaborator" }]);
    await w.save(U.soundResp, null, [{ team: unowned, level: "collaborator" }]);
  });

  it("Programa manages them for its own team without Responsable", async () => {
    await faculty(U.programResp, mine, U.soundCollab);
    expect(await w.can(U.soundCollab, "assign", mine)).toBe(true);
    await faculty(U.programResp, mine, U.soundCollab, false);
    expect(await w.can(U.soundCollab, "assign", mine)).toBe(false);
  });

  it("not for a team without Responsable that Programa did not create (negative)", async () => {
    await expect(faculty(U.programResp, unowned, U.soundResp)).rejects.toThrow(
      /Forbidden/,
    );
    // nor for the base teams, with or without Responsable
    await expect(
      faculty(U.programResp, w.teams.sound_stream, U.soundResp),
    ).rejects.toThrow(/Forbidden/);
  });

  it("Administración authorizes a team and Programa can manage it; the authorization is revocable at once", async () => {
    await expect(
      w.as(
        U.programResp,
        `select public.authorize_program_team('${unowned}',true)`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await w.as(
      U.admin,
      `select public.authorize_program_team('${unowned}',true)`,
    );
    await faculty(U.programResp, unowned, U.soundResp);
    expect(await w.can(U.soundResp, "assign", unowned)).toBe(true);
    await w.as(
      U.admin,
      `select public.authorize_program_team('${unowned}',false)`,
    );
    await expect(
      faculty(U.programResp, unowned, U.soundResp, false),
    ).rejects.toThrow(/Forbidden/);
    // what was already granted stays until someone who may manage it removes it
    expect(await w.can(U.soundResp, "assign", unowned)).toBe(true);
    await w.as(
      U.admin,
      `select public.set_member_faculty('${org}','${unowned}','${id(U.soundResp)}','assign',false)`,
    );
  });

  it("once the team has a Responsable, Programa no longer manages its faculties; the Responsable does", async () => {
    await naming(U.programResp, mine, U.other);
    await expect(faculty(U.programResp, mine, U.soundCollab)).rejects.toThrow(
      /Forbidden/,
    );
    await faculty(U.other, mine, U.soundCollab);
    expect(await w.can(U.soundCollab, "assign", mine)).toBe(true);
    await naming(U.programResp, mine, U.other, false);
  });

  it("Programa never reaches faculties of Música, an existing team with its own Responsable", async () => {
    await w.save(U.plain, null, [
      { team: w.teams.music, level: "collaborator" },
    ]);
    await expect(
      faculty(U.programResp, w.teams.music, U.plain),
    ).rejects.toThrow(/Forbidden/);
    await w.save(U.plain, null, []);
  });

  it("the Programa flag cannot be changed by Programa", async () => {
    await expect(
      w.as(
        U.programResp,
        `update public.teams set program_managed=false where id='${mine}'`,
      ),
    ).rejects.toThrow();
    expect(await managed(mine)).toBe(true);
  });
});

describe("hardening (second review)", () => {
  it("create_team refuses a name that maps to a base team key", async () => {
    for (const name of ["Música", "sonido stream", "PROGRAMA"])
      await expect(create(U.programResp, name)).rejects.toThrow(/Invalid name/);
  });

  it("naming a Responsable waits for a concurrent faculty change on the same account", async () => {
    const t = await teamId(U.programResp, "Carrera");
    await naming(U.programResp, t, U.musicCollab);
    // the account is now Responsable: a faculty can no longer be set on it
    await expect(
      w.as(
        U.programResp,
        `select public.set_member_faculty('${org}','${t}','${id(U.musicCollab)}','assign',true)`,
      ),
    ).rejects.toThrow();
    const left = await w.db.query(
      `select 1 from public.member_faculties where team_id='${t}'`,
    );
    expect(left.rows).toHaveLength(0);
  });
});
