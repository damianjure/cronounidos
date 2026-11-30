import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org } from "../helpers/e18-world";

// PENDIENTES h:136: el directorio del Integrante cuenta a quien figura en una tarea
// activa que puede ver. Quien quedó «en revisión» (salió del equipo, E18 T13) ya no.
describe("directorio del Integrante y tareas en revisión", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const sees = async (who: number, person: string) =>
    (
      await x.w.as<{ n: number }>(
        who,
        `select count(*)::int n from public.people where org_id='${org}' and id='${person}'`,
      )
    ).rows[0].n === 1;

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("quien figura en una tarea activa de mi equipo se ve; en revisión, no", async () => {
    // P.plain solo comparte con la Colaboradora de Sonido esta tarea.
    expect(await sees(U.soundCollab, P.plain)).toBe(false);
    const t = await x.task(
      x.teams.sound,
      "Cables",
      [P.plain, P.soundCollab],
      P.soundCollab,
    );
    // Control positivo: la misma consulta, con la tarea normal.
    expect(await sees(U.soundCollab, P.plain)).toBe(true);
    await x.w.db.exec(
      `update public.area_task_assignees set review_pending = true where task_id='${t}' and person_id='${P.plain}'`,
    );
    expect(await sees(U.soundCollab, P.plain)).toBe(false);
    // Quien sigue asignada con normalidad no cambia.
    expect(await sees(U.soundResp, P.soundCollab)).toBe(true);
  });
});
