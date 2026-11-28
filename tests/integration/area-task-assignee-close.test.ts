import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P } from "../helpers/e18-world";

// H51: una persona asignada a la tarea (assignee simple, is_responsible=false)
// no podía marcarla lista; solo su responsable o el responsable del equipo.
// La llega la ejecuta, tiene que poder cerrarla — decidido en la revisión por
// roles (docs/pruebas/RUTA-REVISION-POR-ROLES.md, Grupo A).
describe("set_area_task_done para un asignado sin rol de responsable", () => {
  let x: Awaited<ReturnType<typeof e18World>>;

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("deja a un asignado simple cerrar y reabrir su tarea", async () => {
    const t = await x.task(x.teams.music, "Cargar la letra", [P.musicCollab]);
    const ans = x.outcome(
      U.musicCollab,
      `select public.set_area_task_done('${t}', true)`,
    );
    expect(await ans).toBe("ALLOWED");
    // done vive en la fila de area_tasks, no cambia el status de la tarea
    const row = (
      await x.w.db.query<{ done: boolean }>(
        `select done from public.area_tasks where id='${t}'`,
      )
    ).rows[0];
    expect(row.done).toBe(true);
    const done = (
      await x.w.db.query<{ done: boolean }>(
        `select done from public.area_tasks where id='${t}'`,
      )
    ).rows[0].done;
    expect(done).toBe(true);
    // y puede revertirlo (el estado del equipo se recalcula igual)
    const rev = x.outcome(
      U.musicCollab,
      `select public.set_area_task_done('${t}', false)`,
    );
    expect(await rev).toBe("ALLOWED");
  });

  it("sigue bloqueando a quien no interviene en la tarea", async () => {
    const t = await x.task(x.teams.music, "De otro", [P.musicResp]);
    expect(
      await x.outcome(
        U.soundCollab,
        `select public.set_area_task_done('${t}', true)`,
      ),
    ).not.toBe("ALLOWED");
  });

  it("anota al asignado (no a Producción) como quien la cerró", async () => {
    const t = await x.task(x.teams.music, "La cierro yo", [P.musicCollab]);
    await x.w.as(
      U.musicCollab,
      `select public.set_area_task_done('${t}', true)`,
    );
    const row = (
      await x.w.db.query<{ done_by_production: boolean; done: boolean }>(
        `select done_by_production, done from public.area_tasks where id='${t}'`,
      )
    ).rows[0];
    expect(row.done).toBe(true);
    expect(row.done_by_production).toBe(false);
  });
});
