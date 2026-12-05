import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, meeting } from "../helpers/e18-world";
import { id, org } from "../helpers/access-world";

// Owner decision (05/12/2026): a team is not «Lista» until every necesaria
// task is done.
describe("Lista needs every necesaria task done", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  let needed: string;
  const set = (who: number, state: string) =>
    x.outcome(
      who,
      `select public.set_area_state('${meeting}','${x.teams.music}','${state}')`,
    );
  const state = async () =>
    (
      await x.w.db.query<{ state: string }>(
        `select state from public.meeting_area_state where meeting_id='${meeting}' and team_id='${x.teams.music}'`,
      )
    ).rows[0]?.state ?? "pending";
  const sql = (q: string) => x.w.db.exec(q);

  beforeAll(async () => {
    x = await e18World();
    await sql(
      `update public.area_tasks set required=false where meeting_id='${meeting}' and team_id='${x.teams.music}'`,
    );
    needed = await x.task(x.teams.music, "Imprescindible", [P.musicCollab]);
    const optional = await x.task(x.teams.music, "Opcional", [P.musicCollab]);
    await sql(
      `update public.area_tasks set required=true where id='${needed}';update public.area_tasks set required=false where id='${optional}'`,
    );
  });
  afterAll(async () => await x.w.db.close());

  it("rejects Lista from the Responsable and from Admin", async () => {
    expect(await set(U.musicResp, "ready")).toMatch(/Pending tasks/);
    expect(await set(U.admin, "ready")).toMatch(/Pending tasks/);
    expect(await state()).toBe("pending");
  });

  it("keeps the other states available", async () => {
    expect(await set(U.musicResp, "not_involved")).toBe("ALLOWED");
    expect(await set(U.musicResp, "pending")).toBe("ALLOWED");
  });

  it("does not count optional, cancelled or deleted tasks", async () => {
    for (const status of ["cancelled", "deleted"]) {
      const t = await x.task(x.teams.music, `Fuera ${status}`, [P.musicCollab]);
      await sql(
        `update public.area_tasks set required=true, status='${status}' where id='${t}'`,
      );
    }
    expect(
      await x.outcome(
        U.musicCollab,
        `select public.set_area_task_done('${needed}', true)`,
      ),
    ).toBe("ALLOWED");
    expect(await set(U.musicResp, "ready")).toBe("ALLOWED");
    expect(await state()).toBe("ready");
  });

  it("answers Forbidden, not Pending, to whoever may not set the state", async () => {
    await x.task(x.teams.music, "Falta una", [P.musicCollab]);
    await sql(
      `update public.area_tasks set required=true where title='Falta una'`,
    );
    for (const who of [U.musicCollab, U.soundResp])
      expect(await set(who, "ready")).toMatch(/Forbidden/);
    await sql(`delete from public.area_task_assignees where task_id in
      (select id from public.area_tasks where title='Falta una');
      delete from public.area_tasks where title='Falta una'`);
  });

  it("ignores proposed tasks and other teams' tasks", async () => {
    const proposed = await x.task(x.teams.music, "Propuesta", []);
    await sql(
      `update public.area_tasks set required=true, status='proposed', proposed_by='${id(U.programResp)}' where id='${proposed}'`,
    );
    const other = await x.task(x.teams.sound, "De otro equipo", []);
    await sql(`update public.area_tasks set required=true where id='${other}'`);
    await set(U.musicResp, "pending");
    expect(await set(U.musicResp, "ready")).toBe("ALLOWED");
  });

  it("leaves «Lista» when a finished task is released", async () => {
    const t = await x.task(x.teams.music, "Tomada", []);
    await sql(
      `update public.area_tasks set required=true, needs_responsible=false where id='${t}'`,
    );
    const run = (q: string) => x.outcome(U.musicCollab, q);
    expect(await run(`select public.claim_area_task('${t}')`)).toBe("ALLOWED");
    expect(await run(`select public.set_area_task_done('${t}', true)`)).toBe(
      "ALLOWED",
    );
    await set(U.musicResp, "ready");
    expect(await state()).toBe("ready");
    expect(await run(`select public.release_area_task('${t}')`)).toBe(
      "ALLOWED",
    );
    expect(await state()).toBe("pending");
  });

  it("leaves «Lista» when template tasks are copied in", async () => {
    const draft = id(710);
    const template = id(711);
    await sql(
      `insert into public.meetings(id,org_id,title,date,start_local_time) values('${draft}','${org}','Borrador',current_date+21,'10:00');
       insert into public.meeting_templates(id,org_id,name) values('${template}','${org}','Con tareas');
       insert into public.template_area_tasks(org_id,template_id,team_id,title,required) values('${org}','${template}','${x.teams.music}','De plantilla',true)`,
    );
    const run = (q: string) => x.outcome(U.admin, q);
    const mine = `'${draft}','${x.teams.music}'`;
    expect(await run(`select public.set_area_state(${mine},'ready')`)).toBe(
      "ALLOWED",
    );
    expect(
      await run(
        `select public.copy_template_area_prep('${draft}','${template}',true)`,
      ),
    ).toBe("ALLOWED");
    const { rows } = await x.w.db.query<{ state: string }>(
      `select state from public.meeting_area_state where meeting_id='${draft}' and team_id='${x.teams.music}'`,
    );
    expect(rows[0].state).toBe("pending");
  });
});
