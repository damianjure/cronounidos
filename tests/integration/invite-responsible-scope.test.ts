import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Owner decision 10/12/2026 (DECISIONS.md, «Documentos sin contradicciones»):
// the Responsable de Programa invites Responsables only where they may name
// them, that is, teams with program_managed. Never base teams nor Programa.
let w: World;
const managed = id(900),
  custom = id(901);

const mayInvite = async (by: number, team: string, level: string) =>
  (
    await w.db.query<{ ok: boolean }>(
      `select private.user_may_invite('${org}','${id(by)}',null,'[{"team":"${team}","level":"${level}"}]'::jsonb,null) as ok`,
    )
  ).rows[0].ok;

beforeAll(async () => {
  w = await World.create();
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  await w.as(
    U.programResp,
    `insert into public.teams(id,org_id,name) values('${managed}','${org}','Acogida')`,
  );
  await w.db.exec(
    `insert into public.teams(id,org_id,name) values('${custom}','${org}','Jóvenes')`,
  );
});
afterAll(async () => await w.db.close());

describe("who the Responsable de Programa may invite", () => {
  it("invites a Responsable only to a program-managed team", async () => {
    expect(await mayInvite(U.programResp, managed, "responsible")).toBe(true);
    for (const team of [w.teams.music, w.teams.sound, w.teams.program, custom])
      expect(await mayInvite(U.programResp, team, "responsible")).toBe(false);
  });
  it("a base team flagged as program-managed is still out of reach", async () => {
    await w.db.exec(
      `update public.teams set program_managed=true where id='${w.teams.music}'`,
    );
    expect(await mayInvite(U.programResp, w.teams.music, "responsible")).toBe(
      false,
    );
  });
  it("keeps inviting Integrantes to any team", async () => {
    for (const team of [w.teams.music, w.teams.program, managed, custom])
      expect(await mayInvite(U.programResp, team, "collaborator")).toBe(true);
  });
  it("Administración still invites a Responsable anywhere", async () => {
    expect(await mayInvite(U.admin, w.teams.music, "responsible")).toBe(true);
  });
});
