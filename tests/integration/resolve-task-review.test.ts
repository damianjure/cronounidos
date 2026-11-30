import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P } from "../helpers/e18-world";

// E18 T13 (PENDIENTES h:134): a restored task keeps the person who left the team
// «en revisión». The Responsable drops them or swaps them for someone on the team.
describe("resolve_task_review", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const resolve = (who: number, t: string, person: string, to?: string) =>
    x.outcome(
      who,
      `select public.resolve_task_review('${t}','${person}',${to ? `'${to}'` : "null"})`,
    );
  const people = async (t: string) =>
    (
      await x.w.db.query<{ person_id: string; review_pending: boolean }>(
        `select person_id, review_pending from public.area_task_assignees where task_id='${t}' order by person_id`,
      )
    ).rows;
  // A task restored while `leaver` is no longer in the music team.
  const waiting = async (title: string) => {
    const t = await x.task(
      x.teams.music,
      title,
      [P.musicCollab, P.musicResp],
      P.musicCollab,
    );
    await x.outcome(
      U.musicResp,
      `select public.remove_area_task('${t}','Error')`,
    );
    await x.w.db.exec(
      `delete from public.team_memberships where team_id='${x.teams.music}' and person_id='${P.musicCollab}'`,
    );
    await x.outcome(U.admin, `select public.restore_area_task('${t}')`);
    return t;
  };
  const rejoin = () =>
    x.w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) select org_id,'${x.teams.music}','${P.musicCollab}' from public.teams where id='${x.teams.music}' on conflict do nothing`,
    );

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("«Quitar» removes only that person and leaves the rest of the task alone", async () => {
    const t = await waiting("Quitar");
    expect(await resolve(U.musicResp, t, P.musicCollab)).toBe("ALLOWED");
    expect((await people(t)).map((r) => r.person_id)).toEqual([P.musicResp]);
    expect(await x.status(t)).toBe("active");
    await rejoin();
  });

  it("«Reasignar» swaps them for a member of the team and tells the new person", async () => {
    const t = await waiting("Reasignar");
    const before = (
      await x.w.db.query(`select 1 from public.assignment_notifications`)
    ).rows.length;
    await x.w.db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) select org_id,'${x.teams.music}','${P.plain}' from public.teams where id='${x.teams.music}' on conflict do nothing`,
    );
    expect(await resolve(U.musicResp, t, P.musicCollab, P.plain)).toBe(
      "ALLOWED",
    );
    const now = await people(t);
    expect(now.map((r) => r.person_id).sort()).toEqual(
      [P.musicResp, P.plain].sort(),
    );
    expect(now.every((r) => !r.review_pending)).toBe(true);
    expect(
      (await x.w.db.query(`select 1 from public.assignment_notifications`)).rows
        .length,
    ).toBeGreaterThan(before);
    await rejoin();
  });

  it("does not move the responsible: a task that needs one still needs one", async () => {
    const t = await waiting("Responsable");
    await resolve(U.musicResp, t, P.musicCollab);
    expect(
      (
        await x.w.db.query<{ n: boolean }>(
          `select needs_responsible n from public.area_tasks where id='${t}'`,
        )
      ).rows[0].n,
    ).toBe(true);
    await rejoin();
  });

  it("refuses a replacement who is not in the team, is the same person or is already assigned", async () => {
    const t = await waiting("Reemplazo malo");
    expect(await resolve(U.musicResp, t, P.musicCollab, P.soundCollab)).toMatch(
      /Invalid/,
    );
    expect(await resolve(U.musicResp, t, P.musicCollab, P.musicCollab)).toMatch(
      /Invalid/,
    );
    expect(await resolve(U.musicResp, t, P.musicCollab, P.musicResp)).toMatch(
      /Invalid/,
    );
    expect((await people(t)).map((r) => r.person_id).sort()).toEqual(
      [P.musicCollab, P.musicResp].sort(),
    );
    await rejoin();
  });

  it("refuses a person who is not waiting for review", async () => {
    const t = await waiting("No pendiente");
    expect(await resolve(U.musicResp, t, P.musicResp)).toMatch(/Invalid/);
    await rejoin();
  });

  it("only who manages this team's tasks may; the same call works for the Responsable", async () => {
    const t = await waiting("Permisos");
    expect(await resolve(U.soundResp, t, P.musicCollab)).toMatch(/Forbidden/);
    expect(await resolve(U.musicCollab, t, P.musicCollab)).toMatch(/Forbidden/);
    expect(await resolve(U.musicResp, t, P.musicCollab)).toBe("ALLOWED");
    await rejoin();
  });

  it("is not available without a session, nor on a task that is not active", async () => {
    const t = await waiting("Sin sesión");
    expect(await resolve(0, t, P.musicCollab)).toMatch(/Forbidden|permission/i);
    await x.outcome(
      U.musicResp,
      `select public.cancel_area_task('${t}','Ya no')`,
    );
    expect(await resolve(U.musicResp, t, P.musicCollab)).toMatch(/Forbidden/);
    await rejoin();
  });
});
