import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, id, org, U, meeting } from "../helpers/e18-world";

// H47 · decisión del propietario del 28/11/2026: el Integrante del equipo lee
// el contenido de los bloques de su equipo EN CONSULTA (canEdit: false) y la
// escritura sigue cerrada. Antes recibía «No encontramos esta reunión» para la
// reunión de su propio equipo.
describe("get_team_block_notes para un integrante del equipo", () => {
  let x: Awaited<ReturnType<typeof e18World>>;

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("el integrante lee el snapshot de su equipo en modo consulta", async () => {
    const rows = await x.rows(
      U.musicCollab,
      `select public.get_team_block_notes('${meeting}','${x.teams.music}') as r`,
    );
    const r = (rows[0] as { r: { title: string; canEdit: boolean } }).r;
    expect(r.title).toBe("Domingo 1");
    expect(r.canEdit).toBe(false);
  });

  it("quien gestiona el equipo recibe canEdit: true", async () => {
    const rows = await x.rows(
      U.musicResp,
      `select public.get_team_block_notes('${meeting}','${x.teams.music}') as r`,
    );
    expect((rows[0] as { r: { canEdit: boolean } }).r.canEdit).toBe(true);
  });

  // Audit 29/12/2026: the screen asked for the responsibles with only these two
  // permissions and broke on the refusal. Reading and assigning are not editing.
  it("un integrante que puede asignar lee en consulta, pero no los responsables", async () => {
    await x.w.db
      .exec(`insert into public.permission_grants(org_id,subject_user_id,team_id,permission)
      select '${org}','${id(U.musicCollab)}','${x.teams.music}',p::public.permission_action
      from unnest(array['assign','read_people']) p on conflict do nothing`);
    const args = `'${meeting}','${x.teams.music}'`;
    const [row] = (await x.rows(
      U.musicCollab,
      `select public.has_permission('${org}','assign','${x.teams.music}') as assign,
        public.get_team_block_notes(${args}) as r`,
    )) as { assign: boolean; r: { canEdit: boolean } }[];
    expect(row.assign).toBe(true);
    expect(row.r.canEdit).toBe(false);
    const refused = await x.w
      .as(U.musicCollab, `select public.get_team_block_responsibles(${args})`)
      .catch((error) => error);
    // The code the screen reads as «not for this person».
    expect(refused.code).toBe("42501");
  });

  it("un integrante de otro equipo no lo ve", async () => {
    expect(
      await x.outcome(
        U.soundCollab,
        `select public.get_team_block_notes('${meeting}','${x.teams.music}')`,
      ),
    ).not.toBe("ALLOWED");
  });

  it("el integrante sigue sin poder escribir", async () => {
    const block = "00000000-0000-0000-0000-0000000000aa";
    expect(
      await x.outcome(
        U.musicCollab,
        `select public.save_team_block_notes('${meeting}','${x.teams.music}','${block}',1,'Intrusión')`,
      ),
    ).not.toBe("ALLOWED");
  });
});
