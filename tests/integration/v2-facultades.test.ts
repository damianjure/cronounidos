import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 stage 2, S4/S5: individual faculties (asignar, confirmar a otros, editar
// funciones; control del vivo in Programa) per person and team, off by default.
// The per-team switches (area_switches) are retired without conversion.
const MIGRATION = "20261112130000_facultades_individuales.sql";
const FACULTIES = ["assign", "confirm", "edit_roles"] as const;

let w: World;
const grant = (
  by: number,
  team: string,
  user: number,
  faculty: string,
  on = true,
) =>
  w.as(
    by,
    `select public.set_member_faculty('${org}','${team}','${id(user)}','${faculty}',${on})`,
  );
const faculties = async (user: number, team: string) =>
  (
    await w.db.query<{ faculty: string }>(
      `select faculty from public.member_faculties where user_id='${id(user)}' and team_id='${team}' order by 1`,
    )
  ).rows.map((r) => r.faculty);

describe("retired switches: no conversion, nobody gains (rehearsal over old data)", () => {
  let before: Record<number, string[]>;
  let after: Record<number, string[]>;
  beforeAll(async () => {
    const old = await World.create(0, MIGRATION);
    const t = old.teams;
    await old.save(U.musicCollab, null, [
      { team: t.music, level: "collaborator" },
    ]);
    await old.save(U.programCollab, null, [
      { team: t.program, level: "collaborator" },
    ]);
    await old.save(U.soundCollab, null, [
      { team: t.sound, level: "collaborator" },
    ]);
    await old.save(U.musicResp, null, [
      { team: t.music, level: "responsible" },
    ]);
    await old.save(U.programResp, null, [
      { team: t.program, level: "responsible" },
    ]);
    await old.save(U.pastor, "consulta");
    await old.save(U.admin, "admin");
    // Switches the way a Responsable left them in V1.
    await old.db.exec(`
      insert into public.area_switches(org_id,team_id,switch,enabled) values
       ('${org}','${t.music}','assign',true),('${org}','${t.music}','confirm',true),
       ('${org}','${t.music}','read_people',true),('${org}','${t.music}','operate_live',true),
       ('${org}','${t.program}','operate_live',true),('${org}','${t.program}','assign',true),
       ('${org}','${t.program}','read_people',false),
       ('${org}','${t.sound}','read_content',true)`);
    const users = Object.values(U);
    const snapshot = async () =>
      Object.fromEntries(
        await Promise.all(
          users.map(async (u) => [u, await old.grants(u)] as const),
        ),
      );
    before = await snapshot();
    await old.applyFrom(MIGRATION);
    after = await snapshot();
    w = old;
  });
  afterAll(async () => await w.db.close());

  it("every account ends with a subset of the grants it had (nobody gains)", () => {
    for (const [user, grants] of Object.entries(after))
      expect(grants.filter((g) => !before[Number(user)].includes(g))).toEqual(
        [],
      );
  });
  it("switch-derived grants disappear: Música Integrante loses assign/confirm; Programa Integrante loses assign/operate_live", () => {
    expect(before[U.musicCollab]).toEqual(
      expect.arrayContaining(["assign@music", "confirm@music"]),
    );
    expect(after[U.musicCollab]).toEqual(["read_agenda"]);
    expect(after[U.programCollab]).not.toContain("assign");
    expect(after[U.programCollab]).not.toContain("operate_live");
    expect(after[U.soundCollab]).toEqual(["read_agenda"]);
  });
  it("what is not a switch stays: Responsables, Administración, Pastor and the Programa package", () => {
    expect(after[U.musicResp]).toEqual(before[U.musicResp]);
    expect(after[U.programResp]).toEqual(before[U.programResp]);
    expect(after[U.admin]).toEqual(before[U.admin]);
    expect(after[U.pastor]).toEqual(before[U.pastor]);
    expect(after[U.programCollab]).toEqual(
      expect.arrayContaining(["plan", "edit_schedule", "read_content"]),
    );
  });
  it("a Programa switch that had read_people OFF is still honored (no gain)", () => {
    expect(before[U.programCollab]).not.toContain("read_people");
    expect(after[U.programCollab]).not.toContain("read_people");
  });
  it("the switch functions are gone", async () => {
    await expect(
      w.as(
        U.musicResp,
        `select public.set_area_switch('${org}','${w.teams.music}','assign',true)`,
      ),
    ).rejects.toThrow(/does not exist/);
    await expect(
      w.as(
        U.musicResp,
        `select * from public.area_switch_states('${org}','${w.teams.music}')`,
      ),
    ).rejects.toThrow(/does not exist/);
  });
});

describe("individual faculties", () => {
  beforeAll(async () => {
    w = await World.create();
    const t = w.teams;
    await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
    await w.save(U.musicCollab, null, [
      { team: t.music, level: "collaborator" },
    ]);
    await w.save(U.other, null, [{ team: t.music, level: "collaborator" }]);
    await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
    await w.save(U.soundCollab, null, [
      { team: t.sound, level: "collaborator" },
    ]);
    await w.save(U.programResp, null, [
      { team: t.program, level: "responsible" },
    ]);
    await w.save(U.programCollab, null, [
      { team: t.program, level: "collaborator" },
    ]);
    await w.save(U.pastor, "consulta");
  });
  afterAll(async () => await w.db.close());

  it("start off: an Integrante has no faculty", async () => {
    for (const f of FACULTIES) {
      expect(await w.can(U.musicCollab, f, w.teams.music)).toBe(false);
    }
    expect(await faculties(U.musicCollab, w.teams.music)).toEqual([]);
  });

  it.each(FACULTIES)(
    "the Responsable gives and takes back «%s», scoped to the team and the person",
    async (f) => {
      const t = w.teams;
      await grant(U.musicResp, t.music, U.musicCollab, f);
      expect(await w.can(U.musicCollab, f, t.music)).toBe(true);
      // not org-wide, not another team, not another person, not other faculties
      expect(await w.can(U.musicCollab, f)).toBe(false);
      expect(await w.can(U.musicCollab, f, t.sound)).toBe(false);
      expect(await w.can(U.other, f, t.music)).toBe(false);
      for (const g of FACULTIES.filter((x) => x !== f))
        expect(await w.can(U.musicCollab, g, t.music)).toBe(false);
      expect(await w.can(U.musicCollab, "plan")).toBe(false);
      // revocation is immediate
      await grant(U.musicResp, t.music, U.musicCollab, f, false);
      expect(await w.can(U.musicCollab, f, t.music)).toBe(false);
      expect(await faculties(U.musicCollab, t.music)).toEqual([]);
    },
  );

  it("Administración can too; the person records who granted and when", async () => {
    await grant(U.admin, w.teams.music, U.musicCollab, "assign");
    const r = await w.db.query<{ granted_by: string; granted_at: string }>(
      `select granted_by,granted_at from public.member_faculties where user_id='${id(U.musicCollab)}'`,
    );
    expect(r.rows[0].granted_by).toBe(id(U.admin));
    expect(r.rows[0].granted_at).toBeTruthy();
    await grant(U.admin, w.teams.music, U.musicCollab, "assign", false);
  });

  it("nobody else can: Integrante (even on itself), another team's Responsable, Pastor, outsider, foreign admin, anon", async () => {
    for (const who of [
      U.musicCollab,
      U.other,
      U.soundResp,
      U.pastor,
      U.plain,
      U.foreignAdmin,
    ])
      await expect(
        grant(who, w.teams.music, U.musicCollab, "assign"),
      ).rejects.toThrow(/Forbidden/);
    await expect(
      w.as(
        null,
        `select public.set_member_faculty('${org}','${w.teams.music}','${id(U.musicCollab)}','assign',true)`,
      ),
    ).rejects.toThrow();
    expect(await faculties(U.musicCollab, w.teams.music)).toEqual([]);
  });

  it("only for an Integrante of that team; not a Responsable, not an outsider, no unknown faculty", async () => {
    await expect(
      grant(U.admin, w.teams.music, U.musicResp, "assign"),
    ).rejects.toThrow(/Invalid member/);
    await expect(
      grant(U.musicResp, w.teams.music, U.soundCollab, "assign"),
    ).rejects.toThrow(/Invalid member/);
    for (const f of ["plan", "administer", "read_people", "publish", ""])
      await expect(
        grant(U.musicResp, w.teams.music, U.musicCollab, f),
      ).rejects.toThrow(/Invalid faculty/);
  });

  it("control del vivo exists only in Programa, given by Programa's Responsable or Administración", async () => {
    await expect(
      grant(U.musicResp, w.teams.music, U.musicCollab, "operate_live"),
    ).rejects.toThrow(/Invalid faculty/);
    expect(await w.can(U.programCollab, "operate_live")).toBe(false);
    await grant(
      U.programResp,
      w.teams.program,
      U.programCollab,
      "operate_live",
    );
    expect(await w.can(U.programCollab, "operate_live")).toBe(true);
    await grant(U.programResp, w.teams.program, U.programCollab, "assign");
    expect(await w.can(U.programCollab, "assign")).toBe(true); // Programa is org-wide
    await grant(
      U.programResp,
      w.teams.program,
      U.programCollab,
      "operate_live",
      false,
    );
    await grant(
      U.programResp,
      w.teams.program,
      U.programCollab,
      "assign",
      false,
    );
    expect(await w.can(U.programCollab, "operate_live")).toBe(false);
    expect(await w.can(U.programCollab, "assign")).toBe(false);
    // the Programa package of an Integrante is untouched
    for (const p of ["plan", "edit_schedule", "read_people", "read_content"])
      expect(await w.can(U.programCollab, p)).toBe(true);
  });

  it("faculties survive re-saving the ficha while the person stays Integrante, and go when they leave the team", async () => {
    const t = w.teams;
    await grant(U.musicResp, t.music, U.other, "confirm");
    await w.save(U.other, null, [{ team: t.music, level: "collaborator" }]);
    expect(await w.can(U.other, "confirm", t.music)).toBe(true);
    await w.save(U.other, null, [{ team: t.sound, level: "collaborator" }]);
    expect(await faculties(U.other, t.music)).toEqual([]);
    await w.save(U.other, null, [{ team: t.music, level: "collaborator" }]);
    expect(await w.can(U.other, "confirm", t.music)).toBe(false); // does not come back
    // same through the Responsable's own removal
    await grant(U.musicResp, t.music, U.other, "assign");
    await w.as(
      U.musicResp,
      `select public.remove_area_member('${t.music}','${id(U.other)}')`,
    );
    expect(await faculties(U.other, t.music)).toEqual([]);
    expect(await w.can(U.other, "assign", t.music)).toBe(false);
  });

  // E17 T4 (S4): salida y regreso. Las facultades no sobreviven a la membresía y
  // al volver (por cualquier camino) empiezan apagadas.
  it("E17 T4: sacar a la persona y sumarla de nuevo (Responsable) la deja con todo apagado", async () => {
    const t = w.teams;
    await w.save(U.other, null, [{ team: t.music, level: "collaborator" }]);
    await grant(U.musicResp, t.music, U.other, "assign");
    await grant(U.musicResp, t.music, U.other, "edit_roles");
    await w.as(
      U.musicResp,
      `select public.remove_area_member('${t.music}','${id(U.other)}')`,
    );
    await w.as(
      U.musicResp,
      `select public.save_area_member('${t.music}','${id(U.other)}','collaborator')`,
    );
    expect(await faculties(U.other, t.music)).toEqual([]);
    for (const f of FACULTIES)
      expect(await w.can(U.other, f, t.music)).toBe(false);
    await w.save(U.other, null, []);
  });

  it("E17 T4: quien deja de ser Responsable y queda de Integrante empieza sin facultades", async () => {
    const t = w.teams;
    await w.save(U.other, null, [{ team: t.music, level: "responsible" }]);
    await w.save(U.other, null, [{ team: t.music, level: "collaborator" }]);
    expect(await faculties(U.other, t.music)).toEqual([]);
    for (const f of FACULTIES)
      expect(await w.can(U.other, f, t.music)).toBe(false);
    await w.save(U.other, null, []);
  });

  it("E17 T4: el control del vivo de Programa también se apaga al salir y no vuelve", async () => {
    const t = w.teams;
    await w.save(U.other, null, [{ team: t.program, level: "collaborator" }]);
    await grant(U.programResp, t.program, U.other, "operate_live");
    expect(await w.can(U.other, "operate_live", t.program)).toBe(true);
    await w.save(U.other, null, []);
    await w.save(U.other, null, [{ team: t.program, level: "collaborator" }]);
    expect(await w.can(U.other, "operate_live", t.program)).toBe(false);
    await w.save(U.other, null, []);
  });

  it("becoming Responsable replaces faculties with the team's own scope; nothing is added org-wide", async () => {
    const t = w.teams;
    await w.save(U.other, null, [{ team: t.music, level: "collaborator" }]);
    await grant(U.musicResp, t.music, U.other, "edit_roles");
    await w.save(U.other, null, [{ team: t.music, level: "responsible" }]);
    expect(await faculties(U.other, t.music)).toEqual([]);
    expect(await w.can(U.other, "assign", t.music)).toBe(true);
    expect(await w.can(U.other, "assign")).toBe(false);
    await w.save(U.other, null, []);
  });

  it("members read their own faculties and their team's Responsable reads the team's; others read none", async () => {
    await grant(U.musicResp, w.teams.music, U.musicCollab, "assign");
    const own = await w.as(
      U.musicCollab,
      `select faculty from public.member_faculties`,
    );
    expect(own.rows).toEqual([{ faculty: "assign" }]);
    const team = await w.as(
      U.musicResp,
      `select user_id from public.member_faculties where team_id='${w.teams.music}'`,
    );
    expect(team.rows.length).toBe(1);
    expect(
      (await w.as(U.soundResp, `select * from public.member_faculties`)).rows,
    ).toEqual([]);
    expect(
      (await w.as(U.plain, `select * from public.member_faculties`)).rows,
    ).toEqual([]);
    await expect(
      w.as(U.musicResp, `delete from public.member_faculties`),
    ).rejects.toThrow();
    await expect(
      w.as(
        U.musicResp,
        `insert into public.member_faculties(org_id,team_id,user_id,faculty) values('${org}','${w.teams.music}','${id(U.other)}','assign')`,
      ),
    ).rejects.toThrow();
    await grant(U.musicResp, w.teams.music, U.musicCollab, "assign", false);
  });

  it("a granted faculty is really usable: «puede asignar» passes the assignment gate of that team only", async () => {
    await grant(U.musicResp, w.teams.music, U.musicCollab, "confirm");
    const ok = await w.as<{ ok: boolean }>(
      U.musicCollab,
      `select private.can('${org}','confirm','${w.teams.music}') ok`,
    );
    const no = await w.as<{ ok: boolean }>(
      U.musicCollab,
      `select private.can('${org}','confirm','${w.teams.sound}') ok`,
    );
    expect([ok.rows[0].ok, no.rows[0].ok]).toEqual([true, false]);
    await grant(U.musicResp, w.teams.music, U.musicCollab, "confirm", false);
  });
});
