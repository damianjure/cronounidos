import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E17 T3 (S3): nombrar Responsable es una propuesta que la persona acepta;
// hasta entonces Programa sigue gestionando; al aceptar el equipo es autónomo.
// Programa hereda a quien lo suceda y se avisa a los Integrantes en cada cambio.
let w: World;
let team: string;

const naming = (by: number, user: number, on = true) =>
  w.as(by, `select public.set_team_responsible('${team}','${id(user)}',${on})`);
const proposalOf = async (user: number) =>
  (
    await w.db.query<{ id: string; status: string }>(
      `select id,status from public.team_responsible_proposals where team_id='${team}' and user_id='${id(user)}' order by created_at desc, id desc limit 1`,
    )
  ).rows[0];
const respond = async (by: number, proposal: string, accept: boolean) =>
  w.as(
    by,
    `select public.respond_team_responsible('${proposal}',${accept}) as r`,
  );
const faculty = (by: number, user: number, f = "assign") =>
  w.as(
    by,
    `select public.set_member_faculty('${org}','${team}','${id(user)}','${f}',true)`,
  );
const notices = async (user: number, kind: string) =>
  (
    await w.db.query<{ payload_json: Record<string, unknown> }>(
      `select payload_json from public.assignment_notifications where user_id='${id(user)}' and kind='${kind}' order by created_at, id`,
    )
  ).rows.map((r) => r.payload_json);
const level = async (user: number) =>
  (
    await w.db.query<{ level: string }>(
      `select level from public.area_roles where team_id='${team}' and user_id='${id(user)}'`,
    )
  ).rows[0]?.level ?? null;

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  team = (
    await w.as<{ id: string }>(
      U.programResp,
      `select public.create_team('${org}','Jóvenes') as id`,
    )
  ).rows[0].id;
  // Integrantes del equipo: musicCollab (futuro Responsable), soundCollab y plain.
  for (const u of [U.musicCollab, U.soundCollab, U.plain])
    await w.save(u, null, [{ team, level: "collaborator" }]);
  await faculty(U.programResp, U.soundCollab, "assign");
});
afterAll(async () => await w.db.close());

describe("nombrar Responsable es una propuesta", () => {
  it("antes de aceptar nadie es Responsable, Programa sigue gestionando y la persona recibe el aviso", async () => {
    await naming(U.admin, U.musicCollab, true);
    expect(await level(U.musicCollab)).toBe("collaborator");
    expect((await proposalOf(U.musicCollab)).status).toBe("pending");
    await faculty(U.programResp, U.plain, "confirm"); // no falla: Programa gestiona
    expect(await notices(U.musicCollab, "responsible_proposed")).toHaveLength(
      1,
    );
  });

  it("solo la persona propuesta puede responder", async () => {
    const p = await proposalOf(U.musicCollab);
    await expect(respond(U.programResp, p.id, true)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(respond(U.soundCollab, p.id, true)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(
      w.as(null, `select public.respond_team_responsible('${p.id}',true)`),
    ).rejects.toThrow(/permission denied/);
    expect((await proposalOf(U.musicCollab)).status).toBe("pending");
  });

  it("al aceptar: es Responsable, Programa deja de gestionar y se conservan las facultades de los Integrantes", async () => {
    const p = await proposalOf(U.musicCollab);
    await respond(U.musicCollab, p.id, true);
    expect(await level(U.musicCollab)).toBe("responsible");
    expect((await proposalOf(U.musicCollab)).status).toBe("accepted");
    await expect(faculty(U.programResp, U.plain, "edit_roles")).rejects.toThrow(
      /Forbidden/,
    );
    await faculty(U.musicCollab, U.plain, "edit_roles"); // el Responsable sí
    const kept = await w.db.query(
      `select 1 from public.member_faculties where team_id='${team}' and user_id='${id(U.soundCollab)}' and faculty='assign'`,
    );
    expect(kept.rows).toHaveLength(1);
  });

  it("avisa: al que nombró, a los Integrantes (quién gestiona) y al nuevo Responsable (resumen de facultades)", async () => {
    expect(await notices(U.admin, "responsible_accepted")).toHaveLength(1);
    const managers = await notices(U.soundCollab, "team_manager_changed");
    expect(managers).toHaveLength(1);
    expect(managers[0]).toMatchObject({ team: "Jóvenes" });
    expect(JSON.stringify(managers[0])).toMatch(
      /Música|musica|Persona|gestiona/i,
    );
    expect(await notices(U.musicCollab, "team_manager_changed")).toHaveLength(
      0,
    );
    const summary = await notices(U.musicCollab, "faculties_summary");
    expect(summary).toHaveLength(1);
    expect(JSON.stringify(summary[0])).toMatch(/3|tres|facultad/i);
  });

  it("una propuesta ya respondida no se responde dos veces", async () => {
    const p = await proposalOf(U.musicCollab);
    await expect(respond(U.musicCollab, p.id, true)).rejects.toThrow(
      /Invalid proposal/,
    );
  });
});

describe("rechazo, reemplazo y salida", () => {
  it("quitar al Responsable lo deja como Integrante, devuelve la gestión a Programa y avisa a los Integrantes", async () => {
    const before = (await notices(U.plain, "team_manager_changed")).length;
    await naming(U.admin, U.musicCollab, false);
    expect(await level(U.musicCollab)).toBe("collaborator");
    expect(
      (
        await w.db.query(
          `select 1 from public.permission_grants where team_id='${team}' and subject_user_id='${id(U.musicCollab)}' and source='area_role'`,
        )
      ).rows,
    ).toHaveLength(0);
    await faculty(U.programResp, U.plain, "confirm");
    expect((await notices(U.plain, "team_manager_changed")).length).toBe(
      before + 1,
    );
    // As a member they manage nothing on the team any more.
    await expect(faculty(U.musicCollab, U.plain, "assign")).rejects.toThrow(
      /Forbidden/,
    );
    await expect(
      w.as(
        U.musicCollab,
        `select public.save_area_member('${team}','${id(U.plain)}','viewer')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await expect(naming(U.musicCollab, U.plain, true)).rejects.toThrow(
      /Forbidden/,
    );
    expect(
      (
        await w.db.query<{ ok: boolean }>(
          `select has_function_privilege('anon','public.set_team_responsible(uuid,uuid,boolean)','execute') as ok`,
        )
      ).rows[0].ok,
    ).toBe(false);
  });

  it("rechazar no cambia nada y avisa a quien propuso", async () => {
    await w.save(U.musicCollab, null, [{ team, level: "collaborator" }]);
    await naming(U.admin, U.musicCollab, true);
    await respond(U.musicCollab, (await proposalOf(U.musicCollab)).id, false);
    expect((await proposalOf(U.musicCollab)).status).toBe("declined");
    expect(await level(U.musicCollab)).toBe("collaborator");
    await faculty(U.programResp, U.plain, "confirm");
    expect(await notices(U.admin, "responsible_declined")).toHaveLength(1);
  });

  it("un nombramiento nuevo cancela la propuesta pendiente anterior", async () => {
    await naming(U.admin, U.musicCollab, true);
    const first = await proposalOf(U.musicCollab);
    await naming(U.admin, U.soundCollab, true);
    expect(
      (
        await w.db.query<{ status: string }>(
          `select status from public.team_responsible_proposals where id='${first.id}'`,
        )
      ).rows[0].status,
    ).toBe("cancelled");
    await expect(respond(U.musicCollab, first.id, true)).rejects.toThrow(
      /Invalid proposal/,
    );
    await respond(U.soundCollab, (await proposalOf(U.soundCollab)).id, true);
    expect(await level(U.soundCollab)).toBe("responsible");
    await naming(U.admin, U.soundCollab, false);
  });

  it("quien no puede nombrar no crea propuestas, y la tabla no se escribe directo", async () => {
    await expect(naming(U.musicResp, U.plain, true)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(
      w.as(
        U.programResp,
        `insert into public.team_responsible_proposals(org_id,team_id,user_id,proposed_by) values('${org}','${team}','${id(U.plain)}','${id(U.programResp)}')`,
      ),
    ).rejects.toThrow(/permission denied|row-level/);
  });
});

describe("sucesión de Responsable de Programa", () => {
  it("la nueva persona hereda la gestión, recibe el aviso de los equipos que gestiona, y quien deja de serlo la pierde", async () => {
    const t = w.teams;
    await w.save(U.other, null, [{ team: t.program, level: "responsible" }]);
    const gained = await notices(U.other, "program_teams_managed");
    expect(gained).toHaveLength(1);
    expect(JSON.stringify(gained[0])).toContain("Jóvenes");
    await faculty(U.other, U.plain, "edit_roles");
    // quien creó el equipo deja de ser Responsable de Programa
    await w.save(U.programResp, null, [
      { team: t.program, level: "collaborator" },
    ]);
    await expect(faculty(U.programResp, U.plain, "assign")).rejects.toThrow(
      /Forbidden/,
    );
    await faculty(U.other, U.plain, "assign");
  });
});

describe("propuestas frente a otros caminos", () => {
  it("si Administración nombra por el editor, la propuesta pendiente queda cancelada", async () => {
    const t = w.teams;
    await w.save(U.programResp, null, [
      { team: t.program, level: "responsible" },
    ]);
    await w.save(U.soundCollab, null, [{ team, level: "collaborator" }]);
    await naming(U.admin, U.musicCollab, true);
    const p = await proposalOf(U.musicCollab);
    await w.save(U.soundCollab, null, [{ team, level: "responsible" }]);
    expect((await proposalOf(U.musicCollab)).status).toBe("cancelled");
    await expect(respond(U.musicCollab, p.id, true)).rejects.toThrow(
      /Invalid proposal/,
    );
    await w.save(U.soundCollab, null, [{ team, level: "collaborator" }]);
  });

  it("si quien propuso pierde su autoridad, aceptar no da el cargo", async () => {
    await naming(U.admin, U.musicCollab, true);
    const p = await proposalOf(U.musicCollab);
    // As a proposal the Coordinador made while they still could (until 29/12/2026).
    await w.db.exec(
      `update public.team_responsible_proposals set proposed_by='${id(U.programResp)}' where id='${p.id}'`,
    );
    await respond(U.musicCollab, p.id, true);
    expect((await proposalOf(U.musicCollab)).status).toBe("cancelled");
    expect(await level(U.musicCollab)).toBe("collaborator");
  });

  it("un tercero no ve las propuestas", async () => {
    await w.save(U.programResp, null, [
      { team: w.teams.program, level: "responsible" },
    ]);
    await naming(U.admin, U.musicCollab, true);
    const r = await w.as(
      U.plain,
      `select * from public.team_responsible_proposals`,
    );
    expect(r.rows).toHaveLength(0);
  });

  it("Programa no nombra en ningún equipo, tampoco en los que gestiona", async () => {
    for (const base of [team, w.teams.music, w.teams.program])
      await expect(
        w.as(
          U.programResp,
          `select public.set_team_responsible('${base}','${id(U.plain)}',true)`,
        ),
      ).rejects.toThrow(/Forbidden/);
  });
});
